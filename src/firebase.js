
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDj5lYuqudasUESh5qyTVEAskquzqqfGY8",
  authDomain: "vibe-space-3e4df.firebaseapp.com",
  projectId: "vibe-space-3e4df",
  storageBucket: "vibe-space-3e4df.firebasestorage.app",
  messagingSenderId: "346037369088",
  appId: "1:346037369088:web:49e72de2ebb12c828d5be5",
  measurementId: "G-C75SR3BFEF"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

