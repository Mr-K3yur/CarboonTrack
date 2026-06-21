/**
 * firebase-config.js
 * -------------------
 * Central Firebase configuration for CarboonTrack.
 * Replace YOUR_FIREBASE_API_KEY and appId below with values from
 * Firebase Console → Project Settings → General → Your apps → Config.
 */

const firebaseConfig = {
  apiKey:            "YOUR_FIREBASE_API_KEY",
  authDomain:        "carbontrack-627ab.firebaseapp.com",
  projectId:         "carbontrack-627ab",
  storageBucket:     "carbontrack-627ab.firebasestorage.app",
  messagingSenderId: "327993565790",
  appId:             "YOUR_APP_ID"
};

// Initialise Firebase (compat SDK loaded via CDN in HTML)
firebase.initializeApp(firebaseConfig);

// Expose shared references
const auth = firebase.auth();
const db   = firebase.firestore();
