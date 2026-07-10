package com.suyogshejal.caltrack

import android.app.Activity
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.view.WindowManager
import android.view.animation.AnimationUtils
import android.widget.LinearLayout
import android.widget.TextView

/**
 * FullScreenReminderActivity
 *
 * A native Android Activity that shows a custom full-screen water reminder UI.
 * This is the same mechanism used by:
 *   - Phone call incoming screens
 *   - Clock alarm screens
 *
 * It wakes the screen, dismisses the keyguard overlay (shows over lock screen),
 * and displays a fully custom branded UI with action buttons.
 *
 * Triggered by notifee's fullScreenAction pointing to this activity's class name.
 */
class FullScreenReminderActivity : Activity() {

    private val autoDismissHandler = Handler(Looper.getMainLooper())
    private val AUTO_DISMISS_MS = 60_000L // auto-dismiss after 60 seconds if ignored

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // ── Step 1: Wake screen & show over lock screen ──────────────────────
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            // Android 8.1+ API
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        }

        // Keep screen on while activity is visible + show when locked (all API levels)
        window.addFlags(
            WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or
            WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
            WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
            WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD
        )

        // Full screen immersive mode (hide status bar & navigation bar)
        window.decorView.systemUiVisibility = (
            View.SYSTEM_UI_FLAG_FULLSCREEN or
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
            View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
        )

        setContentView(R.layout.activity_fullscreen_reminder)

        // ── Step 2: Dismiss the notification that triggered us ────────────────
        val notifId = intent.getIntExtra("notifee_notification_id", -1)
        if (notifId != -1) {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.cancel(notifId)
        }

        // ── Step 3: Pulse animation on the water drop emoji ──────────────────
        val dropEmoji = findViewById<TextView>(R.id.tvDropEmoji)
        val pulseAnim = android.view.animation.ScaleAnimation(
            0.9f, 1.1f, 0.9f, 1.1f,
            android.view.animation.Animation.RELATIVE_TO_SELF, 0.5f,
            android.view.animation.Animation.RELATIVE_TO_SELF, 0.5f
        ).apply {
            duration = 800
            repeatCount = android.view.animation.Animation.INFINITE
            repeatMode = android.view.animation.Animation.REVERSE
        }
        dropEmoji.startAnimation(pulseAnim)

        // ── Step 4: Button handlers ───────────────────────────────────────────
        val btnDrank = findViewById<LinearLayout>(R.id.btnDrank)
        val btnSnooze = findViewById<LinearLayout>(R.id.btnSnooze)

        btnDrank.setOnClickListener {
            autoDismissHandler.removeCallbacksAndMessages(null)
            // Open the main app on WaterTrackerScreen
            openApp("CALTRACK_WATER_DRANK")
        }

        btnSnooze.setOnClickListener {
            autoDismissHandler.removeCallbacksAndMessages(null)
            // Open the main app with snooze intent
            openApp("CALTRACK_WATER_SNOOZE")
        }

        // ── Step 5: Auto-dismiss after 60 seconds ─────────────────────────────
        autoDismissHandler.postDelayed({ finish() }, AUTO_DISMISS_MS)
    }

    private fun openApp(action: String) {
        val intent = Intent(this, MainActivity::class.java).apply {
            this.action = action
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        startActivity(intent)
        finish()
    }

    override fun onDestroy() {
        super.onDestroy()
        autoDismissHandler.removeCallbacksAndMessages(null)
    }

    // Prevent back button from closing (user must tap a button)
    override fun onBackPressed() {
        // Do nothing — force user to choose Drank or Snooze
    }
}
