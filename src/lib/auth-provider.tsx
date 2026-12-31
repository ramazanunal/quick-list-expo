import { onAuthStateChanged, type User } from "firebase/auth";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { auth } from "@/lib/firebase-auth";

/** Plain copy of the profile fields, rebuilt whenever they may have changed. */
export type Profile = {
  displayName: string | null;
  email: string | null;
  emailVerified: boolean;
  photoURL: string | null;
  /** Sign-in methods, e.g. "password" and "google.com". */
  providers: string[];
};

type AuthState = {
  user: User | null;
  profile: Profile | null;
  /** True until Firebase has restored (or ruled out) a saved session. */
  initializing: boolean;
  /**
   * Picks up profile changes (e.g. a new name or password sign-in), which
   * Firebase doesn't report through onAuthStateChanged.
   */
  refreshUser: () => void;
};

const AuthContext = createContext<AuthState>({
  user: null,
  profile: null,
  initializing: true,
  refreshUser: () => {},
});

function toProfile(user: User | null): Profile | null {
  if (!user) return null;
  return {
    displayName: user.displayName,
    email: user.email,
    emailVerified: user.emailVerified,
    photoURL: user.photoURL,
    providers: user.providerData.map((p) => p.providerId),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(() => ({
    user: auth.currentUser,
    profile: toProfile(auth.currentUser),
    initializing: true,
  }));

  useEffect(
    () =>
      onAuthStateChanged(auth, (user) =>
        setState({ user, profile: toProfile(user), initializing: false }),
      ),
    [],
  );

  const refreshUser = useCallback(
    () =>
      setState((current) => ({
        ...current,
        user: auth.currentUser,
        profile: toProfile(auth.currentUser),
      })),
    [],
  );

  const value = useMemo<AuthState>(
    () => ({ ...state, refreshUser }),
    [state, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
