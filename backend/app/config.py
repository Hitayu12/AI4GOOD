"""Environment configuration."""
import os
from dataclasses import dataclass
from urllib.parse import urlsplit


@dataclass(frozen=True)
class Settings:
    app_name: str = "AI4Good API"
    database_url: str = "sqlite:///./ai4good.db"
    auth_token_ttl_seconds: int = 3600
    login_max_attempts: int = 10
    login_window_seconds: int = 60
    allowed_origins: tuple[str, ...] = ()
    supabase_url: str = ""
    supabase_publishable_key: str = ""

    def __post_init__(self):
        if bool(self.supabase_url) != bool(self.supabase_publishable_key):
            raise ValueError("Set both SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.")
        if self.supabase_url:
            provider = urlsplit(self.supabase_url)
            if (provider.scheme != "https" or not provider.hostname or provider.username or provider.password
                    or provider.path not in {"", "/"} or provider.query or provider.fragment):
                raise ValueError("SUPABASE_URL must be an HTTPS origin.")
            if not self.supabase_publishable_key.startswith("sb_publishable_"):
                raise ValueError("SUPABASE_PUBLISHABLE_KEY must be a publishable key.")
        if not isinstance(self.allowed_origins, tuple) or len(self.allowed_origins) > 20:
            raise ValueError("allowed_origins must be a tuple of at most 20 explicit origins.")
        for origin in self.allowed_origins:
            parsed = urlsplit(origin)
            if (parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username or parsed.password
                or parsed.path or parsed.query or parsed.fragment or "*" in origin or origin != origin.strip()):
                raise ValueError("Each allowed origin must be an explicit HTTP(S) origin without a path.")
            # Accessing port validates its format and range.
            parsed.port
        bounds = {
            "auth_token_ttl_seconds": (60, 86400),
            "login_max_attempts": (1, 1000),
            "login_window_seconds": (1, 3600),
        }
        for name, (minimum, maximum) in bounds.items():
            value = getattr(self, name)
            if type(value) is not int or not minimum <= value <= maximum:
                raise ValueError(f"{name} must be an integer from {minimum} to {maximum}.")


def load_settings() -> Settings:
    name = os.environ.get("AI4GOOD_APP_NAME", "AI4Good API").strip()
    if not name or len(name) > 100:
        raise ValueError("AI4GOOD_APP_NAME must contain 1–100 characters.")
    return Settings(
        app_name=name,
        database_url=os.environ.get("DATABASE_URL", "sqlite:///./ai4good.db"),
        auth_token_ttl_seconds=int(os.environ.get("AUTH_TOKEN_TTL_SECONDS", "3600")),
        login_max_attempts=int(os.environ.get("LOGIN_MAX_ATTEMPTS", "10")),
        login_window_seconds=int(os.environ.get("LOGIN_WINDOW_SECONDS", "60")),
        allowed_origins=tuple(value.strip() for value in os.environ.get("ALLOWED_ORIGINS", "").split(",") if value.strip()),
        supabase_url=os.environ.get("SUPABASE_URL", "").strip(),
        supabase_publishable_key=os.environ.get("SUPABASE_PUBLISHABLE_KEY", "").strip(),
    )

