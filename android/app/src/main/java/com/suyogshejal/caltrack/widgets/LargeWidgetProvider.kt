package com.suyogshejal.caltrack.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews
import com.suyogshejal.caltrack.R
import com.suyogshejal.caltrack.widgets.utils.ProgressRingDrawer
import org.json.JSONObject

class LargeWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (appWidgetId in appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId)
        }
    }

    companion object {
        fun updateAppWidget(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
            val sharedPref = context.getSharedPreferences("CalTrackWidgetData", Context.MODE_PRIVATE)
            val jsonData = sharedPref.getString("widgetData", "{}")
            
            var caloriesEaten = 0
            var targetCalories = 2000
            var waterGlasses = 0
            var waterTarget = 8
            var steps = 0
            var stepsTarget = 10000

            try {
                val json = JSONObject(jsonData!!)
                caloriesEaten = json.optInt("caloriesEaten", 0)
                targetCalories = json.optInt("targetCalories", 2000)
                waterGlasses = json.optInt("waterGlasses", 0)
                waterTarget = json.optInt("waterTarget", 8)
                steps = json.optInt("steps", 0)
                stepsTarget = json.optInt("stepsTarget", 10000)
            } catch (e: Exception) {
                e.printStackTrace()
            }

            val calRemaining = Math.max(0, targetCalories - caloriesEaten)
            val waterRemaining = Math.max(0, waterTarget - waterGlasses)
            val stepsRemaining = Math.max(0, stepsTarget - steps)

            val calPercent = if (targetCalories > 0) caloriesEaten.toFloat() / targetCalories.toFloat() else 0f
            val waterPercent = if (waterTarget > 0) waterGlasses.toFloat() / waterTarget.toFloat() else 0f
            val stepsPercent = if (stepsTarget > 0) steps.toFloat() / stepsTarget.toFloat() else 0f

            val views = RemoteViews(context.packageName, R.layout.widget_large)

            // Date Header
            val dateFormat = java.text.SimpleDateFormat("MMM dd", java.util.Locale.getDefault())
            val dateStr = "Today, " + dateFormat.format(java.util.Date())
            views.setTextViewText(R.id.widget_date_text, dateStr)

            // Calories Row
            views.setTextViewText(R.id.widget_cal_title, "🔥  %,d / %,d kcal".format(caloriesEaten, targetCalories))
            views.setTextViewText(R.id.widget_cal_subtitle, "%,d kcal left".format(calRemaining))
            views.setTextViewText(R.id.widget_cal_percent, "${Math.round(calPercent * 100)}%")

            // Water Row
            views.setTextViewText(R.id.widget_water_title, "💧  %,d / %,d cups".format(waterGlasses, waterTarget))
            views.setTextViewText(R.id.widget_water_subtitle, "%,d cups left".format(waterRemaining))
            views.setTextViewText(R.id.widget_water_percent, "${Math.round(waterPercent * 100)}%")

            // Steps Row
            views.setTextViewText(R.id.widget_steps_title, "👣  %,d / %,d steps".format(steps, stepsTarget))
            views.setTextViewText(R.id.widget_steps_subtitle, "%,d steps left".format(stepsRemaining))
            views.setTextViewText(R.id.widget_steps_percent, "${Math.round(stepsPercent * 100)}%")

            // Draw half progress ring
            val bitmap = ProgressRingDrawer.drawHalfProgressRings(
                width = 360, 
                height = 360, 
                caloriesPercent = calPercent, 
                waterPercent = waterPercent, 
                stepsPercent = stepsPercent
            )
            views.setImageViewBitmap(R.id.widget_progress_ring, bitmap)

            // Setup click to open app
            val intent = android.content.Intent(context, com.suyogshejal.caltrack.MainActivity::class.java)
            val pendingIntent = android.app.PendingIntent.getActivity(
                context, 
                0, 
                intent, 
                android.app.PendingIntent.FLAG_IMMUTABLE or android.app.PendingIntent.FLAG_UPDATE_CURRENT
            )
            views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)
            // Can attach to individual buttons too if we want
            views.setOnClickPendingIntent(R.id.btn_open_app, pendingIntent)
            views.setOnClickPendingIntent(R.id.btn_add_water, pendingIntent)
            views.setOnClickPendingIntent(R.id.btn_log_food, pendingIntent)

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }
}
