import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup } from "firebase/auth";

// Primary Firebase Project Config
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// Initialize Primary Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Secondary Firebase Project Config
const firebaseConfig2 = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY_2 || import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN_2 || import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID_2 || import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET_2 || import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID_2 || import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID_2 || import.meta.env.VITE_FIREBASE_APP_ID
};

// Initialize Secondary Firebase
const app2 = initializeApp(firebaseConfig2, "app2");
export const auth2 = getAuth(app2);

// Tertiary Firebase Project Config
const firebaseConfig3 = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY_3 || import.meta.env.VITE_FIREBASE_API_KEY_2 || import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN_3 || import.meta.env.VITE_FIREBASE_AUTH_DOMAIN_2 || import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID_3 || import.meta.env.VITE_FIREBASE_PROJECT_ID_2 || import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET_3 || import.meta.env.VITE_FIREBASE_STORAGE_BUCKET_2 || import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID_3 || import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID_2 || import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID_3 || import.meta.env.VITE_FIREBASE_APP_ID_2 || import.meta.env.VITE_FIREBASE_APP_ID
};

// Initialize Tertiary Firebase
const app3 = initializeApp(firebaseConfig3, "app3");
export const auth3 = getAuth(app3);

const authByProject = {
  1: auth,
  2: auth2,
  3: auth3
};

export const signInWithGoogle = (projectNum = 1, emailHint = "") => {
  const provider = new GoogleAuthProvider();

  // gmail.send scope is required for report email sending from user's personal account.
  // Firebase-1, Firebase-2, and Firebase-3 all use this scope.
  provider.addScope('https://www.googleapis.com/auth/gmail.send');

  if (emailHint) {
    provider.setCustomParameters({ login_hint: emailHint });
  }
  const targetAuth = authByProject[projectNum] || auth;
  return signInWithPopup(targetAuth, provider);
};
