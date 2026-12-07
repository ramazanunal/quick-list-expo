import { getAuth } from "firebase/auth";

import { app } from "@/lib/firebase";

// On web, Firebase persists the session in the browser by default.
export const auth = getAuth(app);
