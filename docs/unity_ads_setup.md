# Unity Ads — Native Android Bridge Setup

## Overview
`UnityAdsService.ts` is fully implemented as an abstraction layer. It talks to a
native Android module called `UnityAdsBridge`. This document explains exactly what
you need to wire on the Android side.

---

## 1. Add the Unity Ads SDK

In `android/app/build.gradle`:

```groovy
dependencies {
    // ... existing deps
    implementation 'com.unity3d.ads:unity-ads:4.12.2'
}
```

In `android/build.gradle` (project-level), confirm you have:

```groovy
repositories {
    google()
    mavenCentral()
}
```

---

## 2. Initialize in MainApplication

**Kotlin** (`MainApplication.kt`):
```kotlin
import com.unity3d.ads.UnityAds

class MainApplication : Application(), ReactApplication {
    override fun onCreate() {
        super.onCreate()
        // Initialize Unity Ads — test mode is true in debug builds
        UnityAds.initialize(this, "6113282", BuildConfig.DEBUG)
    }
}
```

---

## 3. Create the Native Module

Create `android/app/src/main/java/com/caltrack/UnityAdsBridgeModule.kt`:

```kotlin
package com.caltrack

import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.unity3d.ads.*

class UnityAdsBridgeModule(reactContext: ReactApplicationContext)
    : ReactContextBaseJavaModule(reactContext), IUnityAdsLoadListener, IUnityAdsShowListener {

    override fun getName() = "UnityAdsBridge"

    @ReactMethod fun initialize(gameId: String, testMode: Boolean) {
        // Already initialized in MainApplication; no-op here
    }

    @ReactMethod fun load(placementId: String) {
        UnityAds.load(placementId, this)
    }

    @ReactMethod fun show(placementId: String) {
        val activity = currentActivity ?: return
        UnityAds.show(activity, placementId, UnityAdsShowOptions(), this)
    }

    // IUnityAdsLoadListener
    override fun onUnityAdsAdLoaded(placementId: String) {
        emit("UnityAdsLoaded", placementId)
    }
    override fun onUnityAdsFailedToLoad(placementId: String, error: UnityAds.UnityAdsLoadError, message: String) {
        emit("UnityAdsError", placementId)
    }

    // IUnityAdsShowListener
    override fun onUnityAdsShowComplete(placementId: String, state: UnityAdsShowCompletionState) {
        if (state == UnityAdsShowCompletionState.COMPLETED) {
            emit("UnityAdsRewardEarned", placementId)
        }
        emit("UnityAdsClosed", placementId)
    }
    override fun onUnityAdsShowFailure(placementId: String, error: UnityAds.UnityAdsShowError, message: String) {
        emit("UnityAdsClosed", placementId)
    }
    override fun onUnityAdsShowStart(placementId: String) {}
    override fun onUnityAdsShowClick(placementId: String) {}

    private fun emit(event: String, placementId: String) {
        reactApplicationContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(event, placementId)
    }

    // Required for addListener/removeListeners (RN EventEmitter protocol)
    @ReactMethod fun addListener(eventName: String) {}
    @ReactMethod fun removeListeners(count: Int) {}
}
```

---

## 4. Register the Module

Create `android/app/src/main/java/com/caltrack/UnityAdsBridgePackage.kt`:

```kotlin
package com.caltrack

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class UnityAdsBridgePackage : ReactPackage {
    override fun createNativeModules(ctx: ReactApplicationContext): List<NativeModule> =
        listOf(UnityAdsBridgeModule(ctx))
    override fun createViewManagers(ctx: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}
```

In `MainApplication.kt`, add to `getPackages()`:
```kotlin
packages.add(UnityAdsBridgePackage())
```

---

## 5. Ad Unit IDs

| Type          | Placement ID            |
|---------------|-------------------------|
| Interstitial  | `Interstitial_Android`  |
| Rewarded      | `Rewarded_Android`      |
| Banner        | `Banner_Android`        |

Game ID: **6113282**

---

## 6. Swapping to AdMob Later

Only change `UnityAdsService.ts`:
- Replace `UnityAdsBridge!.load/show` with AdMob SDK calls
- Replace event listeners with AdMob callbacks
- No other file in the app needs to change — all call sites use `unityAdsService.showInterstitial()` etc.

---

## 7. Current Behavior (before bridge is wired)

- `isBridgeAvailable = false` (NativeModules.UnityAdsBridge is null)
- All `show*` methods call `onComplete()` immediately — **user is never blocked**
- No crashes, no empty screens
- `UnityBannerView` returns `null` (invisible)
