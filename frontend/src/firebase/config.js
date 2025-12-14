// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyB6wIjeL5S-4il1wcgwJ2hjt5T106etJcM",
  authDomain: "srdspeertutorweb.firebaseapp.com",
  projectId: "srdspeertutorweb",
  storageBucket: "srdspeertutorweb.firebasestorage.app",
  messagingSenderId: "700804416373",
  appId: "1:700804416373:web:2e41150e0afa5f168b493c"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication and get a reference to the service
export const auth = getAuth(app);

// Initialize Cloud Firestore and get a reference to the service
export const db = getFirestore(app);

export default app;

