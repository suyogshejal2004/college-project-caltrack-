# CalTrack: Smart Calories Counter App with AI

CalTrack is an offline-first, privacy-focused mobile application built with React Native that helps users track their daily calories, water intake, step count, and weight. It utilizes Gemini AI for intelligent food scanning, WatermelonDB for fast local storage, and Firebase for cloud synchronization.

## Features

* **AI Food Scanner:** Instantly identify foods and estimate their nutritional value using your device's camera and Gemini AI vision models.
* **Barcode Scanner:** Quickly scan food labels to retrieve accurate nutrition data.
* **Nutrition Tracking:** Log your daily meals, track macronutrients (protein, carbs, fats), and monitor your overall caloric intake.
* **Calorie Tracking:** Set your daily caloric goals and track your progress throughout the day.
* **Water Tracking:** Log your water intake with customizable cup sizes and receive daily hydration reminders.
* **Weight Tracking:** Monitor your weight changes over time and calculate your BMI.
* **Reports & Insights:** View detailed charts and statistics of your health data on a daily, weekly, and monthly basis.
* **Daily Goals:** Customize your personalized health goals based on your activity level and diet type.
* **Notifications:** Receive gentle reminders to drink water and log your meals.
* **User Profile:** Manage your personal information, activity levels, and dietary preferences for a tailored experience.

## Screenshots

*(Placeholder for screenshots - Add screenshots here)*
| Dashboard | AI Scanner | Insights |
| :---: | :---: | :---: |
| ![Dashboard](#) | ![AI Scanner](#) | ![Insights](#) |

## Tech Stack

* **Frontend:** React Native (TypeScript)
* **Local Database:** WatermelonDB (SQLite)
* **Cloud Database & Auth:** Firebase (Firestore, Authentication, Cloud Messaging)
* **State Management:** Zustand
* **AI Integration:** Google Gemini AI
* **Navigation:** React Navigation

## Prerequisites

Ensure you have the following installed before setting up the project:

* **Node.js** (v18+ recommended)
* **npm** or **Yarn**
* **Android Studio** (for Android development)
* **Java JDK** (v17 recommended for React Native)
* **React Native CLI**
* **Android SDK** (Configured via Android Studio)

## Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/suyogshejal2004/college-project-caltrack-.git
   cd college-project-caltrack-
   ```

2. Install dependencies:
   ```bash
   npm install
   ```
   *(or use `yarn install` if you prefer Yarn)*

## Firebase Setup Guide

For security reasons, all Firebase configuration files (`google-services.json`, `GoogleService-Info.plist`) and environment variables containing API keys have been intentionally excluded from this repository. 

You must set up your own Firebase project to run this application:

1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a new project.
2. Enable the following services in your Firebase project:
   * **Firebase Authentication:** (Enable Email/Password sign-in).
   * **Firestore:** Create a Cloud Firestore database.
   * **Cloud Messaging:** For push notifications.
3. Register your Android app within the Firebase project.
4. Download the generated `google-services.json` file.
5. Place the `google-services.json` file in the following directory:
   ```
   android/app/google-services.json
   ```
6. *(If supporting iOS)* Register your iOS app, download the `GoogleService-Info.plist`, and place it in the `ios/` folder via Xcode.

## Environment Variables

This project uses environment variables to manage API keys securely. We have provided an example file.

1. Copy the example configuration file:
   ```bash
   cp .env.example .env
   ```
2. Open `.env` and fill in your actual values.
3. **Never expose or commit your real `.env` file to version control.**

*Required Variables:*
* `GEMINI_API_KEY`: Required for the AI Food Scanner to function. Get this from [Google AI Studio](https://aistudio.google.com/).

## Running the Project

Start the Metro Bundler:
```bash
npm start
```

In a new terminal window, run the app on your Android emulator or physical device:
```bash
npm run android
```
*(or `npx react-native run-android`)*

## Folder Structure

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

## Troubleshooting

* **Gradle issues:** If the build fails due to Gradle, try cleaning the project:
  ```bash
  cd android && ./gradlew clean && cd ..
  ```
* **Metro issues:** If Metro bundler is caching old files, run:
  ```bash
  npm start -- --reset-cache
  ```
* **Android SDK issues:** Ensure `ANDROID_HOME` is correctly set in your environment variables and points to your Android SDK installation.
* **Firebase configuration missing:** If the app crashes on launch, ensure `android/app/google-services.json` is present and properly formatted.
* **Build failures:** Verify that you are using a compatible version of Node.js and Java JDK (JDK 17 is standard for modern React Native).

## License & Copyright

Please see the [NOTICE.md](./NOTICE.md) file for copyright information. 

This repository is shared for educational and portfolio purposes. You may view the source code and use it for learning. You may not copy, redistribute, rebrand, publish, or commercialize this project or any substantial portion of it without prior written permission from the copyright owner.
