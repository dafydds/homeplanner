import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as fbSignOut, type User } from 'firebase/auth';
import { collection, onSnapshot } from 'firebase/firestore';
import { auth, db, googleProvider } from './firebase';
import type { Member } from './types';

type State =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'notFamily'; user: User }
  | { status: 'ready'; user: User; me: Member; members: Member[] };

interface AuthValue {
  state: State;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [members, setMembers] = useState<Member[] | null | 'denied'>(null);

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  useEffect(() => {
    if (!user) {
      setMembers(null);
      return;
    }
    return onSnapshot(
      collection(db, 'members'),
      (snap) =>
        setMembers(
          snap.docs
            .map((d) => ({ ...(d.data() as Omit<Member, 'email'>), email: d.id }))
            .sort((a, b) => (a.role === b.role ? 0 : a.role === 'parent' ? -1 : 1)),
        ),
      () => setMembers('denied'),
    );
  }, [user]);

  const state: State = useMemo(() => {
    if (user === undefined) return { status: 'loading' };
    if (user === null) return { status: 'signedOut' };
    if (members === null) return { status: 'loading' };
    const email = user.email?.toLowerCase();
    const me = members === 'denied' ? undefined : members.find((m) => m.email === email);
    if (members === 'denied' || !me) return { status: 'notFamily', user };
    return { status: 'ready', user, me, members };
  }, [user, members]);

  const value = useMemo<AuthValue>(
    () => ({
      state,
      signIn: async () => {
        await signInWithPopup(auth, googleProvider);
      },
      signOut: () => fbSignOut(auth),
    }),
    [state],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}

/** Only call inside the signed-in part of the app. */
export function useFamily() {
  const { state } = useAuth();
  if (state.status !== 'ready') throw new Error('useFamily before sign-in');
  const byEmail = new Map(state.members.map((m) => [m.email, m]));
  return { me: state.me, members: state.members, member: (email: string | null) => (email ? byEmail.get(email) : undefined) };
}
