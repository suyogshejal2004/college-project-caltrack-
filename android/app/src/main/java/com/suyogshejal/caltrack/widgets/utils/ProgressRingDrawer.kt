package com.suyogshejal.caltrack.widgets.utils

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF

object ProgressRingDrawer {

    fun drawProgressRings(
        width: Int,
        height: Int,
        caloriesPercent: Float,
        waterPercent: Float,
        stepsPercent: Float
    ): Bitmap {
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val strokeWidth = width * 0.08f
        val padding = strokeWidth / 2f + 4f

        val paint = Paint().apply {
            isAntiAlias = true
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
            this.strokeWidth = strokeWidth
        }

        // Calories Ring (Outer - Orange/Red)
        val calRadius = (width / 2f) - padding
        val calRect = RectF(
            (width / 2f) - calRadius,
            (height / 2f) - calRadius,
            (width / 2f) + calRadius,
            (height / 2f) + calRadius
        )
        drawRing(canvas, calRect, paint, Color.parseColor("#FF9500"), caloriesPercent)

        // Water Ring (Middle - Blue)
        val waterRadius = calRadius - strokeWidth - 4f
        val waterRect = RectF(
            (width / 2f) - waterRadius,
            (height / 2f) - waterRadius,
            (width / 2f) + waterRadius,
            (height / 2f) + waterRadius
        )
        drawRing(canvas, waterRect, paint, Color.parseColor("#32ADE6"), waterPercent)

        // Steps Ring (Inner - Green)
        val stepsRadius = waterRadius - strokeWidth - 4f
        val stepsRect = RectF(
            (width / 2f) - stepsRadius,
            (height / 2f) - stepsRadius,
            (width / 2f) + stepsRadius,
            (height / 2f) + stepsRadius
        )
        drawRing(canvas, stepsRect, paint, Color.parseColor("#34C759"), stepsPercent)

        return bitmap
    }

    private fun drawRing(canvas: Canvas, rect: RectF, paint: Paint, color: Int, percent: Float) {
        // Draw background track
        paint.color = color
        paint.alpha = 50 // ~20% opacity
        canvas.drawArc(rect, -90f, 360f, false, paint)

        // Draw progress
        paint.alpha = 255 // 100% opacity
        val sweepAngle = 360f * percent.coerceIn(0f, 1f)
        canvas.drawArc(rect, -90f, sweepAngle, false, paint)
    }
fun drawHalfProgressRings(
    width: Int,
    height: Int,
    caloriesPercent: Float,
    waterPercent: Float,
    stepsPercent: Float
):  Bitmap {
        // We only need the left half of the circle + a little padding for the cap
        val strokeWidth = height * 0.12f
        val halfWidth = (width / 2) + strokeWidth.toInt()

        val bitmap = Bitmap.createBitmap(halfWidth, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val padding = strokeWidth / 2f + 4f

        val paint = Paint().apply {
            isAntiAlias = true
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
            this.strokeWidth = strokeWidth
        }

        // Calories Ring (Outer - Orange/Red)
        val calRadius = (height / 2f) - padding
        val calRect = RectF(
            (width / 2f) - calRadius,
            (height / 2f) - calRadius,
            (width / 2f) + calRadius,
            (height / 2f) + calRadius
        )
        drawHalfRing(canvas, calRect, paint, Color.parseColor("#FF453A"), caloriesPercent)

        // Water Ring (Middle - Blue)
        val waterRadius = calRadius - strokeWidth - 8f
        val waterRect = RectF(
            (width / 2f) - waterRadius,
            (height / 2f) - waterRadius,
            (width / 2f) + waterRadius,
            (height / 2f) + waterRadius
        )
        drawHalfRing(canvas, waterRect, paint, Color.parseColor("#32ADE6"), waterPercent)

        // Steps Ring (Inner - Green)
        val stepsRadius = waterRadius - strokeWidth - 8f
        val stepsRect = RectF(
            (width / 2f) - stepsRadius,
            (height / 2f) - stepsRadius,
            (width / 2f) + stepsRadius,
            (height / 2f) + stepsRadius
        )
        drawHalfRing(canvas, stepsRect, paint, Color.parseColor("#32D74B"), stepsPercent)

        return bitmap
    }

    private fun drawHalfRing(canvas: Canvas, rect: RectF, paint: Paint, color: Int, percent: Float) {
        paint.color = color
        paint.alpha = 40 // ~15% opacity
        canvas.drawArc(rect, 90f, 180f, false, paint) // Start at bottom (90), sweep clockwise to top

        paint.alpha = 255 // 100% opacity
        val sweepAngle = 180f * percent.coerceIn(0f, 1f)
        canvas.drawArc(rect, 90f, sweepAngle, false, paint)
    }
}
