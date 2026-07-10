package com.suyogshejal.caltrack

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class WidgetCommunicationModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String {
        return "WidgetCommunicationModule"
    }

    @ReactMethod
    fun syncWidgetData(jsonData: String) {
        val sharedPref: SharedPreferences = reactApplicationContext.getSharedPreferences(
            "CalTrackWidgetData",
            Context.MODE_PRIVATE
        )
        val editor = sharedPref.edit()
        editor.putString("widgetData", jsonData)
        editor.commit() // Use commit() for synchronous write before triggering update

        // Trigger widget update intents
        triggerWidgetUpdate(com.suyogshejal.caltrack.widgets.SmallWidgetProvider::class.java)
        triggerWidgetUpdate(com.suyogshejal.caltrack.widgets.MediumWidgetProvider::class.java)
        triggerWidgetUpdate(com.suyogshejal.caltrack.widgets.LargeWidgetProvider::class.java)
    }

    private fun triggerWidgetUpdate(widgetClass: Class<*>) {
        val appWidgetManager = AppWidgetManager.getInstance(reactApplicationContext)
        val ids = appWidgetManager.getAppWidgetIds(ComponentName(reactApplicationContext, widgetClass))
        
        for (id in ids) {
            when (widgetClass) {
                com.suyogshejal.caltrack.widgets.SmallWidgetProvider::class.java -> {
                    com.suyogshejal.caltrack.widgets.SmallWidgetProvider.updateAppWidget(reactApplicationContext, appWidgetManager, id)
                }
                com.suyogshejal.caltrack.widgets.MediumWidgetProvider::class.java -> {
                    com.suyogshejal.caltrack.widgets.MediumWidgetProvider.updateAppWidget(reactApplicationContext, appWidgetManager, id)
                }
                com.suyogshejal.caltrack.widgets.LargeWidgetProvider::class.java -> {
                    com.suyogshejal.caltrack.widgets.LargeWidgetProvider.updateAppWidget(reactApplicationContext, appWidgetManager, id)
                }
            }
        }
    }
}
