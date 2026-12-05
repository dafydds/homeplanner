import { useState } from 'react';
import { useAuth } from '../auth';

export function SignIn() {
  const { signIn } = useAuth();
  const [error, setError] = useState('');
  return (
    <div className="center-page">
      <img src="/favicon.svg" alt="" width={72} height={72} />
      <h1>Home Planner</h1>
      <p>Jobs, reminders and to-dos for the family.</p>
      <button
        className="primary big"
        onClick={() =>
          signIn().catch((e: { code?: string; message: string }) => {
            if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') setError(e.message);
          })
        }
      >
        Sign in with Google
      </button>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

export function NotFamily() {
  const { state, signOut } = useAuth();
  const email = state.status === 'notFamily' ? state.user.email : '';
  return (
    <div className="center-page">
      <img src="/favicon.svg" alt="" width={72} height={72} />
      <h1>This app is for family only</h1>
      <p>
        {email} isn't on the family list. If that's the wrong account, sign out and try another. Otherwise ask a parent
        to add you in Settings.
      </p>
      <button onClick={signOut}>Sign out</button>
    </div>
  );
}
