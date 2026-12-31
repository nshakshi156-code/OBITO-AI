package com.obitoai.academy.focusguard

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.os.Process
import android.provider.Settings

/**
 * Policy-compliant Android Focus Guard native helper (for Expo Development Build / Prebuild).
 * - Uses ONLY user-approved PACKAGE_USAGE_STATS (Usage Access) for foreground app detection.
 * - Explicitly avoids BIND_ACCESSIBILITY_SERVICE and hidden background monitoring.
 * - Always excludes emergency dialer, phone, and system settings packages.
 */
class ShinobiFocusGuardHelper(private val context: Context) {

  private val essentialAllowedPackages = setOf(
    "com.android.dialer",
    "com.google.android.dialer",
    "com.android.phone",
    "com.android.emergency",
    "com.android.settings",
    "com.obitoai.academy"
  )

  fun hasUsageStatsPermission(): Boolean {
    val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
    val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      appOps.unsafeCheckOpNoThrow(
        AppOpsManager.OPSTR_GET_USAGE_STATS,
        Process.myUid(),
        context.packageName
      )
    } else {
      @Suppress("DEPRECATION")
      appOps.checkOpNoThrow(
        AppOpsManager.OPSTR_GET_USAGE_STATS,
        Process.myUid(),
        context.packageName
      )
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }

  fun openUsageAccessSettings() {
    val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    context.startActivity(intent)
  }

  fun getLaunchableApps(): List<Map<String, String>> {
    val pm = context.packageManager
    val launcherIntent = Intent(Intent.ACTION_MAIN, null).apply {
      addCategory(Intent.CATEGORY_LAUNCHER)
    }
    val resolved = pm.queryIntentActivities(launcherIntent, 0)
    return resolved.mapNotNull { info ->
      val pkg = info.activityInfo?.packageName ?: return@mapNotNull null
      if (essentialAllowedPackages.contains(pkg)) return@mapNotNull null
      val appInfo = info.activityInfo.applicationInfo
      val isSystem = (appInfo.flags and ApplicationInfo.FLAG_SYSTEM) != 0
      if (isSystem) return@mapNotNull null
      val label = info.loadLabel(pm)?.toString() ?: pkg
      mapOf("packageName" to pkg, "appName" to label)
    }.distinctBy { it["packageName"] }
  }

  fun detectForegroundDistractingApp(selectedPackages: Set<String>): String? {
    if (!hasUsageStatsPermission() || selectedPackages.isEmpty()) return null
    val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
    val end = System.currentTimeMillis()
    val start = end - 10_000L
    val events = usm.queryEvents(start, end)
    var latestPkg: String? = null
    val event = UsageEvents.Event()
    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      if (event.eventType == UsageEvents.Event.ACTIVITY_RESUMED) {
        latestPkg = event.packageName
      }
    }
    if (latestPkg == null || essentialAllowedPackages.contains(latestPkg)) {
      return null
    }
    return if (selectedPackages.contains(latestPkg)) latestPkg else null
  }
}
