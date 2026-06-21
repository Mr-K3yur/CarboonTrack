# 🌍 CarboonTrack

**Personal Carbon Footprint Tracker — powered by Google Gemini AI**

[![Built with Firebase](https://img.shields.io/badge/Backend-Firebase-orange?logo=firebase)](https://firebase.google.com)
[![AI by Gemini](https://img.shields.io/badge/AI-Google%20Gemini-blue?logo=google)](https://ai.google.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

---

## 📌 Chosen Vertical

**Personal Carbon Footprint Tracker** — A smart, dynamic web application that helps individuals understand, track, and reduce their carbon footprint through simple daily logging and AI-powered personalised insights.

---

## 💡 Approach and Logic

### Emission Calculation

User inputs are converted to **CO₂ equivalent (CO₂e)** using industry-standard emission factors:

| Category | Factor | Source |
|----------|--------|--------|
| Car travel | 0.21 kg CO₂/km | EPA average passenger vehicle |
| Bus travel | 0.089 kg CO₂/km | DEFRA public transport |
| Cycling / Walking | 0.0 kg CO₂/km | Zero-emission |
| Electricity | 0.42 kg CO₂/hour | US grid average (EIA) |
| Meat meal | 3.3 kg CO₂/meal | Average beef/poultry lifecycle |
| Vegetarian meal | 0.7 kg CO₂/meal | Plant-based average |

### Data Pipeline

1. **Input** → User logs daily activities (transport, energy, food) via the Quick Log form.
2. **Calculation** → Client-side JavaScript multiplies inputs by the emission factors above.
3. **Storage** → Calculated CO₂e values are stored in **Google Firestore** under `users/{uid}/logs/{date}`.
4. **Visualisation** → **Chart.js** renders a stacked bar chart of the last 7 days' emissions.
5. **AI Analysis** → The 7-day dataset is sent to **Google Gemini** via the REST API, which returns 3 personalised, actionable tips.

---

## 🔄 How the Solution Works

### User Journey

```
┌──────────┐    ┌──────────────┐    ┌────────────┐    ┌────────────────┐
│  Login   │───▶│  Log Daily   │───▶│ View Chart │───▶│ Get AI Insights│
│ (Google) │    │  Activities  │    │  (7 Days)  │    │  (Gemini)      │
└──────────┘    └──────────────┘    └────────────┘    └────────────────┘
```

1. **Sign In** — Authenticate with Google via Firebase Auth (or use Demo Mode).
2. **Log Activities** — Enter transport distance, electricity hours, and meals.
3. **View Dashboard** — See today's footprint, weekly total, logging streak, and a stacked bar chart.
4. **Get AI Insights** — Gemini analyses your patterns and suggests 3 specific actions to cut emissions.

### Demo Mode

For quick evaluation, click **"Continue as Demo User"** — this skips Firebase Auth and uses `localStorage` as a data store, so the entire app works without any backend configuration.

---

## 🏗️ Tech Stack

| Layer | Technology | Delivery |
|-------|-----------|----------|
| Frontend | HTML5, CSS3, JavaScript (ES6) | Source files |
| Styling | Tailwind CSS | CDN |
| Charts | Chart.js 4.x | CDN |
| Icons | Font Awesome 6.x | CDN |
| Typography | Inter (Google Fonts) | CDN |
| Auth & DB | Firebase Auth + Firestore | CDN |
| AI | Google Gemini REST API | Fetch |

> **No `node_modules`.** All dependencies are loaded via CDN, keeping the repository well under 10 MB.

---

## 📁 File Structure

```
CarboonTrack/
├── index.html              # Main dashboard
├── login.html              # Authentication page
├── css/
│   └── style.css           # Custom animations & glassmorphism
├── js/
│   ├── firebase-config.js  # Firebase project configuration
│   ├── auth.js             # Google Sign-In & demo mode
│   ├── app.js              # Dashboard logic, charts, metrics
│   └── gemini.js           # Gemini API integration
├── .gitignore
└── README.md
```

---

## ⚙️ Setup

### Prerequisites

- A [Firebase project](https://console.firebase.google.com) with **Authentication** (Google provider) and **Firestore** enabled.
- A [Google Gemini API key](https://aistudio.google.com/app/apikey).

### Configuration

1. Open `js/firebase-config.js` and replace the placeholder values with your Firebase project credentials.
2. Open `js/gemini.js` and replace `YOUR_GEMINI_API_KEY` with your Gemini API key.
3. Open `js/firebase-config.js` and replace `YOUR_APP_ID` with your Firebase app ID (from Firebase Console → Project Settings).
3. In the Firebase Console, enable the **Google** sign-in provider under Authentication → Sign-in method.
4. Set Firestore Security Rules (see below).

### Firestore Security Rules

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

### Run Locally

You can use any static file server:

```bash
# Python
python -m http.server 8000

# Node.js (npx)
npx serve .

# VS Code
# Use the "Live Server" extension
```

Then open `http://localhost:8000/login.html`.

---

## 🔒 Security Note

> **⚠️ The Gemini API key is embedded client-side for hackathon demonstration purposes only.**

In a production environment, the API key would be:
- Stored as a secret in a **Firebase Cloud Function** or **Cloud Run** service.
- Called server-side, so the key is never exposed to the browser.
- Restricted in the Google Cloud Console to specific referrers and APIs.

Firebase Security Rules ensure that each user can only read and write their own data.

---

## ✅ Assumptions Made

1. **Average car emission factor** used is 0.21 kg CO₂/km (EPA estimate for an average passenger vehicle).
2. **Gemini API key** is used client-side for hackathon demonstration speed; in production, this would be routed through a Cloud Function.
3. **Users input approximate data** manually — the app does not connect to external APIs for automatic activity tracking.
4. **Electricity factor** uses the US national grid average; regional values may vary.
5. **Food emission factors** are averaged across common protein types and plant-based alternatives.

---

## 🧪 Testing

- **Input Validation:** HTML5 `type="number"`, `min`, and `step` attributes prevent invalid entries. Form submission gracefully handles empty/zero values.
- **Empty State Handling:** The dashboard renders cleanly with zero data — the chart shows empty bars, metrics show 0.00, and the AI insight panel displays a friendly prompt to start logging.
- **Demo Mode:** The entire app can be tested without Firebase credentials by using the "Demo User" button, which stores data in `localStorage`.
- **Error Handling:** Network failures for Firestore writes and Gemini API calls display user-friendly error messages and fallback states.

---

## 📄 License

MIT © 2026 CarboonTrack Team
