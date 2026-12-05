"""Bearer authentication. Never log credentials or token values."""
from dataclasses import dataclass
from datetime import datetime, timezone
from hashlib import sha256
import math
import secrets
from threading import Lock
import time
from time import monotonic
from typing import Annotated, Literal
import unicodedata
from uuid import UUID

import httpx
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from email_validator import EmailNotValidError, validate_email
from fastapi import APIRouter, Depends, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.orm import Session

from app.database import get_session
from app.errors import APIError, ErrorResponse
from app.models import AuthToken, User


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    email: str = Field(min_length=3, max_length=254, description=(
        "ASCII email address, 3–254 characters after trimming; stored lowercase. "
        "Display-name syntax is not accepted. No deliverability lookup is performed."),
        json_schema_extra={"format": "email"})
    password: SecretStr = Field(min_length=12, max_length=128,
                               description="12–128 characters, preserved exactly; never trimmed.")

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value):
        if not isinstance(value, str):
            raise ValueError("Email must be text.")
        value = value.strip()
        if not value.isascii() or "<" in value or ">" in value or not 3 <= len(value) <= 254:
            raise ValueError("Invalid email.")
        value = value.lower()
        try:
            return validate_email(value, check_deliverability=False,
                                  allow_smtputf8=False).normalized.lower()
        except EmailNotValidError:
            raise ValueError("Invalid email.") from None


class PublicUser(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True)
    id: str
    email: str


class RegistrationResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    user: PublicUser


REGION_CODES = frozenset(
    "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT "
    "NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY AS GU MP PR VI INTL".split()
)


class SchoolAffiliation(BaseModel):
    """Private profile metadata. A self-reported school conveys no access rights."""

    model_config = ConfigDict(extra="forbid", strict=True, str_strip_whitespace=True)
    school_name: str | None = Field(default=None, min_length=1, max_length=70)
    state_code: str | None = Field(default=None, max_length=4)

    @field_validator("school_name")
    @classmethod
    def validate_school(cls, value: str | None) -> str | None:
        if value is not None and any(unicodedata.category(char) in {"Cc", "Cf"} for char in value):
            raise ValueError("School name contains unsupported characters.")
        return value

    @field_validator("state_code")
    @classmethod
    def validate_region(cls, value: str | None) -> str | None:
        if value is not None and value not in REGION_CODES:
            raise ValueError("Choose a listed state or territory.")
        return value


class LoginResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    access_token: str = Field(min_length=43, max_length=43, pattern=r"^[A-Za-z0-9_-]{43}$",
                             description="Opaque bearer secret. Keep in memory; never log it.")
    token_type: Literal["bearer"] = "bearer"
    expires_at: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$",
                            description="Token expiry in UTC, ending in Z.")


class LoginLimiter:
    """Bounded, thread-safe per-peer fixed windows for this single-process MVP."""
    def __init__(self, limit: int, window: int):
        self.limit, self.window = limit, window
        self._lock = Lock()
        self._buckets: dict[str, tuple[float, int]] = {}

    def check(self, peer: str) -> None:
        now = monotonic()
        with self._lock:
            self._buckets = {key: value for key, value in self._buckets.items()
                             if now - value[0] < self.window}
            started, count = self._buckets.get(peer, (now, 0))
            if count >= self.limit:
                raise APIError(429, "login_rate_limited", "Too many login attempts. Try again later.",
                               headers={"Retry-After": str(max(1, math.ceil(self.window - (now - started))))})
            if peer not in self._buckets and len(self._buckets) >= 10000:
                raise APIError(503, "auth_unavailable", "Authentication is temporarily unavailable.")
            self._buckets[peer] = (started, count + 1)


def token_digest(raw_token: str) -> str:
    return sha256(raw_token.encode("ascii")).hexdigest()


def unauthorized() -> APIError:
    return APIError(401, "unauthenticated", "Authentication required.",
                    headers={"WWW-Authenticate": "Bearer"})


@dataclass(frozen=True)
class AuthContext:
    user: User
    token: AuthToken | None


bearer = HTTPBearer(auto_error=False, scheme_name="BearerToken")
DatabaseSession = Annotated[Session, Depends(get_session)]
SUPABASE_ACCOUNT = "!supabase"


def supabase_user(request: Request, raw: str) -> User:
    config = request.app.state.settings
    if len(raw) > 8192 or not raw.isascii() or not all(char.isalnum() or char in "-_." for char in raw):
        raise unauthorized()
    try:
        response = httpx.get(
            f"{config.supabase_url.rstrip('/')}/auth/v1/user",
            headers={"apikey": config.supabase_publishable_key, "Authorization": f"Bearer {raw}"},
            timeout=5,
        )
    except httpx.RequestError:
        raise APIError(503, "auth_unavailable", "Authentication is temporarily unavailable.") from None
    if response.status_code in {400, 401, 403, 404}:
        raise unauthorized()
    if response.status_code != 200:
        raise APIError(503, "auth_unavailable", "Authentication is temporarily unavailable.")
    try:
        identity = response.json()
        user_id = str(UUID(identity["id"]))
        email = Credentials.normalize_email(identity["email"])
        if identity["is_anonymous"] is not False:
            raise ValueError("A named account is required.")
    except (KeyError, AttributeError, TypeError, ValueError):
        raise unauthorized() from None

    with request.app.state.sessions() as identity_session:
        linked_account = select(User).where(User.supabase_user_id == user_id)
        user = identity_session.scalar(linked_account)
        if user is None:
            identity_session.execute(insert(User).values(
                id=user_id, email=email, password_hash=SUPABASE_ACCOUNT, supabase_user_id=user_id,
            ).on_conflict_do_nothing())
            identity_session.commit()
            user = identity_session.scalar(linked_account)
        if user is None:
            raise APIError(409, "account_link_conflict", "Contact the team to link your existing account.")
        try:
            if not user.supabase_profile_imported:
                metadata = identity.get("user_metadata")
                metadata = metadata if isinstance(metadata, dict) else {}
                try:
                    affiliation = SchoolAffiliation(
                        school_name=metadata.get("school_name"), state_code=metadata.get("state_code"),
                    )
                except ValueError:
                    affiliation = SchoolAffiliation()
                # Only the first linked request can import metadata. Existing SQLite values win.
                identity_session.execute(update(User).where(
                    User.id == user.id, User.supabase_profile_imported.is_(False),
                ).values(
                    supabase_profile_imported=True,
                    school_name=func.coalesce(User.school_name, affiliation.school_name),
                    school_region=func.coalesce(User.school_region, affiliation.state_code),
                ))
                identity_session.refresh(user)
            if user.email != email:
                user.email = email
            identity_session.commit()
        except IntegrityError:
            raise APIError(409, "account_link_conflict", "Contact the team to link your existing account.") from None
        return user


def require_auth(request: Request, session: DatabaseSession,
                 credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> AuthContext:
    if credentials is None:
        raise unauthorized()
    raw = credentials.credentials
    if request.app.state.settings.supabase_url:
        user = supabase_user(request, raw)
        return AuthContext(user=session.merge(user, load=False), token=None)
    # Issued tokens are exactly 43 URL-safe ASCII characters (32 random bytes).
    if len(raw) != 43 or any(c not in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_" for c in raw):
        raise unauthorized()
    now = int(time.time())
    token = session.scalar(select(AuthToken).where(
        AuthToken.token_hash == token_digest(raw), AuthToken.expires_at > now,
        AuthToken.created_at <= now, AuthToken.revoked_at.is_(None)))
    if token is None:
        raise unauthorized()
    user = session.get(User, token.user_id)
    if user is None:
        raise unauthorized()
    return AuthContext(user=user, token=token)


def get_current_user(auth: Annotated[AuthContext, Depends(require_auth)]) -> User:
    """Reusable dependency for future owned-resource routes."""
    return auth.user


router = APIRouter(prefix="/api/v1/auth", tags=["auth"], responses={
    422: {"model": ErrorResponse}, 500: {"model": ErrorResponse}})


@router.post("/register", status_code=201, response_model=RegistrationResponse,
             responses={409: {"model": ErrorResponse}})
def register(body: Credentials, request: Request, response: Response, session: DatabaseSession):
    response.headers["Cache-Control"] = "no-store"
    if request.app.state.settings.supabase_url:
        raise APIError(403, "invite_required", "A team invitation is required.")
    user = User(email=body.email,
                password_hash=request.app.state.password_hasher.hash(body.password.get_secret_value()))
    session.add(user)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        if session.scalar(select(User.id).where(User.email == body.email)) is not None:
            raise APIError(409, "email_registered", "Email is already registered.", "email") from None
        raise
    return RegistrationResponse(user=PublicUser.model_validate(user))


@router.post("/login", response_model=LoginResponse, responses={
    401: {"model": ErrorResponse}, 429: {"model": ErrorResponse}, 503: {"model": ErrorResponse}})
def login(body: Credentials, request: Request, response: Response, session: DatabaseSession):
    response.headers["Cache-Control"] = "no-store"
    if request.app.state.settings.supabase_url:
        raise APIError(403, "supabase_sign_in_required", "Sign in with your FutureWorth account.")
    # Do not trust client-supplied X-Forwarded-For. Configure trusted proxies at serving time.
    request.app.state.login_limiter.check(request.client.host if request.client else "unknown")
    user = session.scalar(select(User).where(User.email == body.email))
    hasher: PasswordHasher = request.app.state.password_hasher
    stored = user.password_hash if user else request.app.state.dummy_password_hash
    try:
        hasher.verify(stored, body.password.get_secret_value())
    except (VerificationError, InvalidHashError):
        raise APIError(401, "invalid_credentials", "Invalid email or password.",
                       headers={"WWW-Authenticate": "Bearer"}) from None
    if user is None:
        raise APIError(401, "invalid_credentials", "Invalid email or password.",
                       headers={"WWW-Authenticate": "Bearer"})
    if hasher.check_needs_rehash(user.password_hash):
        user.password_hash = hasher.hash(body.password.get_secret_value())
    raw = secrets.token_urlsafe(32)
    now = int(time.time())
    expires = now + request.app.state.settings.auth_token_ttl_seconds
    session.add(AuthToken(token_hash=token_digest(raw), user_id=user.id,
                          created_at=now, expires_at=expires))
    session.commit()
    return LoginResponse(access_token=raw,
                         expires_at=datetime.fromtimestamp(expires, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"))


@router.get("/me", response_model=PublicUser, responses={401: {"model": ErrorResponse}})
def me(response: Response, user: Annotated[User, Depends(get_current_user)]):
    response.headers["Cache-Control"] = "no-store"
    return PublicUser.model_validate(user)


@router.get("/me/affiliation", response_model=SchoolAffiliation, responses={401: {"model": ErrorResponse}})
def get_affiliation(response: Response, user: Annotated[User, Depends(get_current_user)]):
    response.headers["Cache-Control"] = "no-store"
    return SchoolAffiliation(school_name=user.school_name, state_code=user.school_region)


@router.put("/me/affiliation", response_model=SchoolAffiliation, responses={401: {"model": ErrorResponse}})
def set_affiliation(body: SchoolAffiliation, response: Response,
                    user: Annotated[User, Depends(get_current_user)], session: DatabaseSession):
    user.school_name = body.school_name
    user.school_region = body.state_code
    session.commit()
    response.headers["Cache-Control"] = "no-store"
    return body


@router.post("/logout", status_code=204, response_class=Response,
             responses={401: {"model": ErrorResponse}})
def logout(auth: Annotated[AuthContext, Depends(require_auth)], session: DatabaseSession):
    if auth.token is None:
        raise APIError(400, "supabase_sign_out_required", "Sign out through FutureWorth Auth.")
    # Conditional update preserves the first revocation timestamp under concurrent logout.
    session.execute(update(AuthToken).where(AuthToken.token_hash == auth.token.token_hash,
                                            AuthToken.revoked_at.is_(None)).values(
        revoked_at=max(int(time.time()), auth.token.created_at)))
    session.commit()
    return Response(status_code=204, headers={"Cache-Control": "no-store"})
