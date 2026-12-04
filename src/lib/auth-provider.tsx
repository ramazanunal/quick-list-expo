import { onAuthStateChanged, type User } from "firebase/auth";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { auth } from "@/lib/firebase-auth";

type AuthState = {
  user: User | null;
  /** True until Firebase has restored (or ruled out) a saved session. */
  initializing: boolean;
};

const AuthContext = createContext<AuthState>({
  user: null,
  initializing: true,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: auth.currentUser,
    initializing: true,
  });

  useEffect(
    () =>
      onAuthStateChanged(auth, (user) =>
        setState({ user, initializing: false }),
      ),
    [],
  );

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
