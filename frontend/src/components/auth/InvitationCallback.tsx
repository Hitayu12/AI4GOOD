import { useEffect, useState, type FormEvent } from 'react';
import type { ApiClient } from '../../api/client';
import { ApiError } from '../../api/types';

export function InvitationCallback({ apiClient, onSignIn }: { apiClient: ApiClient; onSignIn: () => void }) {
  const [recovery] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery');
  const [inviteToken, setInviteToken] = useState(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    return ['invite', 'recovery'].includes(hash.get('type') ?? '') ? hash.get('access_token') : null;
  });
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    window.history.replaceState(window.history.state, '', '/auth/callback');
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!inviteToken || busy) return;
    if (password !== confirmation) {
      setError('The passwords don’t match.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await apiClient.setInvitationPassword(inviteToken, password, AbortSignal.timeout(15_000));
      setInviteToken(null);
      setPassword('');
      setConfirmation('');
      setComplete(true);
    } catch (failure) {
      if (failure instanceof ApiError && (failure.status === 401 || failure.status === 403)) {
        setInviteToken(null);
        setPassword('');
        setConfirmation('');
      } else {
        setError(failure instanceof ApiError && failure.status === 422
          ? 'Choose a different password that meets FutureWorth’s password requirements.'
          : 'We couldn’t save your password. Try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  const canSetPassword = apiClient.invitationOnly && Boolean(inviteToken);
  return (
    <section className="fw-panel fw-auth-panel" aria-labelledby="invite-title">
      <h1 id="invite-title">{complete ? 'Your password is set' : recovery ? 'Reset your FutureWorth password' : 'Accept your FutureWorth invitation'}</h1>
      {complete && <p role="status">Sign in with your email address and your new password.</p>}
      {!complete && !canSetPassword && <p role="alert">{recovery ? 'This recovery link is missing or expired. Request another link from the sign-in screen.' : 'This invitation is missing or expired. Ask the FutureWorth team for a fresh invitation.'}</p>}
      {error && <p className="fw-feedback fw-peach" role="alert">{error}</p>}
      {canSetPassword && (
        <form onSubmit={submit} aria-busy={busy}>
          <fieldset disabled={busy}>
            <p className="fw-meta">Use 12 to 128 characters.</p>
            <label className="fw-field">New password
              <input type="password" autoComplete="new-password" minLength={12} maxLength={128}
                required value={password} onChange={(event) => setPassword(event.target.value)} />
            </label>
            <label className="fw-field">Confirm password
              <input type="password" autoComplete="new-password" minLength={12} maxLength={128}
                required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
            </label>
            <button type="submit" className="fw-button fw-auth-submit">{busy ? 'Saving…' : 'Set password'}</button>
          </fieldset>
        </form>
      )}
      <button type="button" className="fw-quiet" disabled={busy} onClick={onSignIn}>Go to sign in</button>
    </section>
  );
}
