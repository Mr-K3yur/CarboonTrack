/**
 * auth.js
 * --------
 * Handles Google Sign-In and Demo-mode authentication.
 * On success, stores user info in sessionStorage and redirects to index.html.
 */

(function () {
  "use strict";

  const btnGoogle = document.getElementById("btn-google-signin");
  const btnDemo   = document.getElementById("btn-demo");
  const errBox    = document.getElementById("auth-error");

  /** Show an error message in the auth card */
  function showError(msg) {
    errBox.textContent = msg;
    errBox.classList.remove("hidden");
  }

  /** Persist minimal user info and redirect */
  function onLoginSuccess(user) {
    sessionStorage.setItem("eco_uid",   user.uid);
    sessionStorage.setItem("eco_name",  user.displayName || "EcoTracker");
    sessionStorage.setItem("eco_photo", user.photoURL || "");
    window.location.href = "index.html";
  }

  // ── Google Sign-In ──
  btnGoogle.addEventListener("click", async () => {
    btnGoogle.disabled = true;
    btnGoogle.innerHTML = '<span class="spinner"></span>';
    try {
      const provider = new firebase.auth.GoogleAuthProvider();
      const result   = await auth.signInWithPopup(provider);
      onLoginSuccess(result.user);
    } catch (err) {
      console.error("Google sign-in error:", err);
      showError(err.message || "Sign-in failed. Please try again.");
      btnGoogle.disabled  = false;
      btnGoogle.innerHTML = `<svg class="w-5 h-5" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59a14.5 14.5 0 0 1 0-9.18l-7.98-6.19a24.1 24.1 0 0 0 0 21.56l7.98-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg> Sign in with Google`;
    }
  });

  // ── Demo Mode ──
  btnDemo.addEventListener("click", () => {
    // Create a deterministic demo user (no Firebase needed)
    const demoUser = {
      uid:         "demo_user_001",
      displayName: "Demo Explorer",
      photoURL:    ""
    };
    sessionStorage.setItem("eco_demo", "true");
    onLoginSuccess(demoUser);
  });

  // ── Auto-redirect if already signed in ──
  auth.onAuthStateChanged((user) => {
    if (user) onLoginSuccess(user);
  });
})();
