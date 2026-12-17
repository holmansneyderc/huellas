// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getPerformance } from "firebase/performance";

// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBEKIwvZLEzHOfMwyV2C0w5FUHcu2At9bw",
  authDomain: "huellas-2026.firebaseapp.com",
  projectId: "huellas-2026",
  storageBucket: "huellas-2026.firebasestorage.app",
  messagingSenderId: "460843110721",
  appId: "1:460843110721:web:e77c7655bb2c29dc07d1c0",
  measurementId: "G-PZ90CQB5EH"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const perf = getPerformance(app);
