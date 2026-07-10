<div align="center">

# 🥗 CalTrack — Smart Calories Counter App with AI

**An offline-first, privacy-focused calorie & nutrition tracker powered by Gemini AI**

[![Platform](https://img.shields.io/badge/platform-Android-3DDC84?logo=android&logoColor=white)](https://play.google.com/store/apps/details?id=com.suyogshejal.caltrack)
[![React Native](https://img.shields.io/badge/React%20Native-TypeScript-61DAFB?logo=react&logoColor=white)](#tech-stack)
[![Firebase](https://img.shields.io/badge/Backend-Firebase-FFCA28?logo=firebase&logoColor=white)](#tech-stack)
[![Gemini AI](https://img.shields.io/badge/AI-Google%20Gemini-4285F4?logo=google&logoColor=white)](#tech-stack)
[![License](https://img.shields.io/badge/License-Proprietary-red.svg)](#license--copyright)

[📲 Get it on Google Play](https://play.google.com/store/apps/details?id=com.suyogshejal.caltrack) · [🐛 Report a Bug](#) · [💡 Request a Feature](#)

</div>

---

## 📖 About the Project

**CalTrack** helps you track your daily calories, water intake, step count, and weight — all in one clean, fast, offline-first app. It uses **Gemini AI** to scan and identify food instantly through your camera, stores your data locally with **WatermelonDB** for speed, and syncs everything securely to the cloud with **Firebase**.

No ads. No clutter. Just your health data, in your control.

---

## ✨ Features

| Category | Description |
|---|---|
| 🤖 **AI Food Scanner** | Instantly identify foods and estimate nutrition using your camera and Gemini AI vision models |
| 📷 **Barcode Scanner** | Scan packaged food labels for accurate nutrition data in seconds |
| 🍽️ **Nutrition Tracking** | Log meals and track macronutrients — protein, carbs, and fats |
| 🔥 **Calorie Tracking** | Set daily caloric goals and monitor your progress in real time |
| 💧 **Water Tracking** | Log intake with custom cup sizes and get daily hydration reminders |
| ⚖️ **Weight Tracking** | Monitor weight changes over time and auto-calculate your BMI |
| 📊 **Reports & Insights** | Visual charts and stats — daily, weekly, and monthly breakdowns |
| 🎯 **Daily Goals** | Personalized targets based on activity level and diet type |
| 🔔 **Smart Notifications** | Gentle reminders to log meals and drink water |
| 👤 **User Profile** | Manage personal info, activity level, and dietary preferences |

---

## 📱 Screenshots

<div align="center">
<table>
<tr>
<td><img src="https://github.com/user-attachments/assets/f3187511-815d-4f5f-9353-5e5e2941e991" width="200"/></td>
<td><img src="https://github.com/user-attachments/assets/dec769c8-b3a3-466a-8b9f-bcb15d65aff9" width="200"/></td>
<td><img src="https://github.com/user-attachments/assets/312e1c27-40f0-4b5d-b666-2ab06b8d3215" width="200"/></td>
</tr>
<tr>
<td><img src="https://github.com/user-attachments/assets/9928815e-1c1a-4ec3-bf49-14bd7624ca4e" width="200"/></td>
<td><img src="https://github.com/user-attachments/assets/6d6c9f14-76ab-4b4a-ade3-f94a7b359735" width="200"/></td>
<td><img src="https://github.com/user-attachments/assets/6dea881a-ea0e-48df-97c6-d55880a17eb9" width="200"/></td>
</tr>
</table>
</div>

<div align="center">

📲 **[Download CalTrack on Google Play →](https://play.google.com/store/apps/details?id=com.suyogshejal.caltrack)**

</div>

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React Native (TypeScript) |
| **Local Database** | WatermelonDB (SQLite) |
| **Cloud & Auth** | Firebase (Firestore, Authentication, Cloud Messaging) |
| **State Management** | Zustand |
| **AI Integration** | Google Gemini AI |
| **Navigation** | React Navigation |

---

## 📋 Prerequisites

Make sure the following are installed before setting up the project:

- **Node.js** (v18+ recommended)
- **npm** or **Yarn**
- **Android Studio** (for Android development)
- **Java JDK** (v17 recommended for React Native)
- **React Native CLI**
- **Android SDK** (configured via Android Studio)

---

## ⚙️ Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/suyogshejal2004/college-project-caltrack-.git
   cd college-project-caltrack-
   ```

2. Install dependencies:
   ```bash
   npm install
   ```
   *(or `yarn install` if you prefer Yarn)*

---

## 🔥 Firebase Setup Guide

For security reasons, all Firebase configuration files (`google-services.json`, `GoogleService-Info.plist`) and API keys have been intentionally excluded from this repository.

You'll need to set up your own Firebase project:

1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a new project.
2. Enable the following services:
   - **Firebase Authentication** (Email/Password sign-in)
   - **Firestore** (Cloud database)
   - **Cloud Messaging** (Push notifications)
3. Register your Android app within the Firebase project.
4. Download the generated `google-services.json` file.
5. Place it at:
   ```
   android/app/google-services.json
   ```
6. *(For iOS support)* Register your iOS app, download `GoogleService-Info.plist`, and add it to the `ios/` folder via Xcode.

---

## 🔑 Environment Variables

This project uses environment variables to manage API keys securely.

1. Copy the example configuration file:
   ```bash
   cp .env.example .env
   ```
2. Open `.env` and fill in your own values.
3. **Never expose or commit your real `.env` file to version control.**

**Required variable:**

| Variable | Description |
|---|---|
| `GEMINI_API_KEY` | Required for the AI Food Scanner. Get yours from [Google AI Studio](https://aistudio.google.com/) |

---

## ▶️ Running the Project

Start the Metro Bundler:
```bash
npm start
```

In a new terminal, run the app on your Android emulator or physical device:
```bash
npm run android
```
*(or `npx react-native run-android`)*

---

## 📁 Folder Structure

```
src/
├── components/   # Reusable UI components (Buttons, Cards, Inputs)
├── screens/      # Full-screen React components (Login, Dashboard)
├── navigation/   # React Navigation navigators and route configurations
├── services/     # API services, AI integrations, and Firebase handlers
├── hooks/        # Custom React hooks containing reusable logic
├── store/        # Zustand state management stores
├── utils/        # Helper functions, formatters, and constants
└── assets/       # Static assets like images, fonts, and icons
```

---

## 🩹 Troubleshooting

| Issue | Fix |
|---|---|
| **Gradle issues** | `cd android && ./gradlew clean && cd ..` |
| **Metro cache issues** | `npm start -- --reset-cache` |
| **Android SDK issues** | Ensure `ANDROID_HOME` is set correctly and points to your Android SDK |
| **Firebase config missing** | Confirm `android/app/google-services.json` exists and is valid |
| **Build failures** | Use a compatible Node.js and JDK version (JDK 17 recommended) |

---

## © License & Copyright

**© 2026 Suyog Abhiman Shejal. All Rights Reserved.**

This project — including its source code, design, UI/UX, branding, app name **"CalTrack"**, and all associated assets — is the original work of **Suyog Abhiman Shejal** and is protected under applicable copyright and intellectual property laws.

This repository is shared publicly for **educational and portfolio purposes only**.

### ❌ You may NOT:
- Copy, clone, or redistribute this project (in whole or in part) as your own
- Rebrand, republish, or resubmit this project under a different name or account
- Publish this project or any derivative of it to the **Google Play Store, Apple App Store**, or any other app distribution platform
- Use this code for commercial purposes without prior written permission
- Submit this project (or a modified version of it) as your own academic or professional work

### ✅ You MAY:
- View and read the source code for learning purposes
- Reference it in discussions, portfolios, or academic citations with proper credit
- Fork it strictly for personal, non-distributed learning

### ⚖️ Legal Notice

Unauthorized copying, redistribution, rebranding, or commercial use of this project — including republishing it to any app store — is a violation of copyright law. The original app is officially published and verifiable at:

🔗 **[CalTrack on Google Play](https://play.google.com/store/apps/details?id=com.suyogshejal.caltrack)**

Any individual or entity found copying, cloning, or publishing this project without explicit written permission from the copyright owner will be subject to **legal action**, including but not limited to DMCA takedown requests and copyright infringement claims.

For permissions, collaboration, or licensing inquiries, please contact the owner directly.

See [`NOTICE.md`](./NOTICE.md) for full copyright details.

---

<div align="center">

Made with ❤️ by **Suyog Abhiman Shejal**

</div>
