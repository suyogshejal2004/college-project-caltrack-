package com.suyogshejal.caltrack

import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule

private val mainHandler = Handler(Looper.getMainLooper())

class SpeechModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private var speechRecognizer: SpeechRecognizer? = null
    private var pendingPromise: Promise? = null

    override fun getName(): String = "SpeechModule"

    @ReactMethod
    fun startListening(locale: String, promise: Promise) {
        mainHandler.post {
            if (!SpeechRecognizer.isRecognitionAvailable(reactContext)) {
                promise.reject("NOT_AVAILABLE", "Speech recognition is not available on this device.")
                return@post
            }

            speechRecognizer?.cancel()
            speechRecognizer?.destroy()
            pendingPromise?.reject("CANCELLED", "New session started.")
            pendingPromise = promise

            // Use currentActivity context — required for correct SpeechRecognizer initialization
            val ctx = reactContext.currentActivity ?: reactContext
            val recognizer = SpeechRecognizer.createSpeechRecognizer(ctx)
            speechRecognizer = recognizer

            recognizer.setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) {
                    sendEvent("onSpeechStart", null)
                }

                override fun onBeginningOfSpeech() {
                    sendEvent("onSpeechRecognizing", null)
                }

                override fun onRmsChanged(rmsdB: Float) {
                    sendEvent("onSpeechVolumeChanged", rmsdB.toDouble())
                }

                override fun onBufferReceived(buffer: ByteArray?) {}

                override fun onEndOfSpeech() {
                    sendEvent("onSpeechEnd", null)
                }

                override fun onError(error: Int) {
                    val (code, msg) = when (error) {
                        SpeechRecognizer.ERROR_AUDIO             -> "ERROR_AUDIO" to "Audio recording error. Please try again."
                        SpeechRecognizer.ERROR_CLIENT            -> "ERROR_CLIENT" to "Client error. Please try again."
                        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "ERROR_PERMISSION" to "Microphone permission is required."
                        SpeechRecognizer.ERROR_NETWORK           -> "ERROR_NETWORK" to "Network error. Check your connection."
                        SpeechRecognizer.ERROR_NETWORK_TIMEOUT   -> "ERROR_TIMEOUT" to "Network timeout. Please try again."
                        SpeechRecognizer.ERROR_NO_MATCH          -> "ERROR_NO_MATCH" to "No speech recognized. Speak clearly and try again."
                        SpeechRecognizer.ERROR_RECOGNIZER_BUSY   -> "ERROR_BUSY" to "Speech recognizer is busy. Wait a moment."
                        SpeechRecognizer.ERROR_SERVER            -> "ERROR_SERVER" to "Speech server error. Try again later."
                        SpeechRecognizer.ERROR_SPEECH_TIMEOUT    -> "ERROR_SPEECH_TIMEOUT" to "No speech detected. Speak after tapping the mic."
                        else                                     -> "ERROR_UNKNOWN" to "Speech error ($error). Please try again."
                    }
                    pendingPromise?.reject(code, msg)
                    pendingPromise = null
                    cleanup()
                }

                override fun onResults(results: Bundle?) {
                    val matches = results
                        ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        ?: emptyList<String>()
                    val text = matches.firstOrNull() ?: ""
                    if (text.isNotBlank()) {
                        pendingPromise?.resolve(text)
                    } else {
                        pendingPromise?.reject("ERROR_EMPTY", "No speech was recognized. Please try again.")
                    }
                    pendingPromise = null
                    cleanup()
                }

                override fun onPartialResults(partialResults: Bundle?) {
                    val partial = partialResults
                        ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        ?.firstOrNull() ?: ""
                    if (partial.isNotBlank()) sendEvent("onSpeechPartialResult", partial)
                }

                override fun onEvent(eventType: Int, params: Bundle?) {}
            })

            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, locale)
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
                putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1500L)
                putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1000L)
            }

            try {
                recognizer.startListening(intent)
            } catch (e: Exception) {
                pendingPromise?.reject("START_FAILED", e.message ?: "Failed to start.")
                pendingPromise = null
                cleanup()
            }
        }
    }

    @ReactMethod
    fun stopListening(promise: Promise) {
        mainHandler.post {
            speechRecognizer?.stopListening()
            promise.resolve(null)
        }
    }

    @ReactMethod
    fun cancel(promise: Promise) {
        pendingPromise?.reject("CANCELLED", "Cancelled by user.")
        pendingPromise = null
        mainHandler.post {
            speechRecognizer?.cancel()
            cleanup()
            promise.resolve(null)
        }
    }

    private fun cleanup() {
        speechRecognizer?.destroy()
        speechRecognizer = null
    }

    private fun sendEvent(eventName: String, data: Any?) {
        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, data)
    }

    override fun onCatalystInstanceDestroy() {
        pendingPromise?.reject("DESTROYED", "App destroyed")
        pendingPromise = null
        mainHandler.post { cleanup() }
    }

    @ReactMethod fun addListener(eventName: String) {}
    @ReactMethod fun removeListeners(count: Int) {}
}
