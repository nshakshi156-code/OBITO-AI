package com.obitoai.academy.focusguard

import android.app.ActivityManager
import android.content.Context
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.functions.Queues

class ObitoFocusModule : Module() {
  private fun helper() = ShinobiFocusGuardHelper(requireNotNull(appContext.reactContext))
  private var requested = false

  override fun definition() = ModuleDefinition {
    Name("ShinobiFocusGuard")
    AsyncFunction("hasUsageStatsPermission") { helper().hasUsageStatsPermission() }
    AsyncFunction("openUsageAccessSettings") { helper().openUsageAccessSettings() }
    AsyncFunction("getLaunchableApps") { helper().getLaunchableApps() }
    AsyncFunction("detectForegroundDistractingApp") { selected: List<String> ->
      helper().detectForegroundDistractingApp(selected.toSet())
    }
    AsyncFunction("pinStudy") {
      val activity = requireNotNull(appContext.currentActivity)
      val manager = activity.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
      check(manager.lockTaskModeState == ActivityManager.LOCK_TASK_MODE_NONE)
      check(Settings.System.getInt(activity.contentResolver, "lock_to_app_enabled", 1) != 0)
      activity.startLockTask()
      requested = true
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("releaseStudy") {
      val activity = appContext.currentActivity
      if (requested && activity != null) {
        val manager = activity.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        if (manager.lockTaskModeState == ActivityManager.LOCK_TASK_MODE_PINNED) activity.stopLockTask()
      }
      requested = false
    }.runOnQueue(Queues.MAIN)
  }
}
