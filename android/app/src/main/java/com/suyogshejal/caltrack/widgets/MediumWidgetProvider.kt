package com.suyogshejal.caltrack.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews
import com.suyogshejal.caltrack.R
import com.suyogshejal.caltrack.widgets.utils.ProgressRingDrawer
import org.json.JSONObject

class MediumWidgetProvider : AppWidgetProvider() {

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

            val remaining = Math.max(0, targetCalories - caloriesEaten)
            
            val calPercent = caloriesEaten.toFloat() / targetCalories.toFloat()
            val waterPercent = waterGlasses.toFloat() / waterTarget.toFloat()
            val stepsPercent = steps.toFloat() / stepsTarget.toFloat()

            val views = RemoteViews(context.packageName, R.layout.widget_medium)
            views.setTextViewText(R.id.widget_calories_remaining, "$remaining")
            views.setTextViewText(R.id.widget_water_status, "💧 $waterGlasses / $waterTarget")

            // Draw progress ring
            val bitmap = ProgressRingDrawer.drawProgressRings(
                width = 300, 
                height = 300, 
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

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }
}
