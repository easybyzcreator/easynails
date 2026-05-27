// Import the functions you need from the SDKs you need
import { initializeApp, getApps, getApp } from "firebase/app";
import { initializeFirestore, CACHE_SIZE_UNLIMITED } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getAnalytics, isSupported } from "firebase/analytics";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyA0n-zQ9psR2rwltBgoQ7MOSOUlVyYKjyM",
  authDomain: "app-easy-nails.firebaseapp.com",
  projectId: "app-easy-nails",
  storageBucket: "app-easy-nails.firebasestorage.app",
  messagingSenderId: "769572710240",
  appId: "1:769572710240:web:c53c13ab9e46f5323da005",
  measurementId: "G-890CBVD76E"
};

// Initialize Firebase with re-initialization check
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Initialize Firestore with specific settings to avoid common sandbox assertion errors
export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
});

export const auth = getAuth(app);

// Analytics only if supported
export const analytics = typeof window !== 'undefined' ? 
  isSupported().then(yes => yes ? getAnalytics(app) : null) : 
  null;
