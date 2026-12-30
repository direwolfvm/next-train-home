# next-train-home


## Android app (wall tablet)

`android/` is a small native Android app (Kotlin, no third-party libraries) that
shows https://nexttrainhome.info in a full-screen WebView. It is built for a
tablet left on a wall:

- no status bar, navigation bar or browser address bar
- the screen stays on while the app is in front
- if the site can't be reached it shows an offline screen, retries every
  15 seconds and reloads as soon as the network comes back
- the Back gesture leaves the settings page but never closes the board

The app holds no API keys. Everything it shows comes from the site, so a site
deploy reaches the tablet with no app update. An app update is only needed to
change the shell itself (`android/app/src/main/java/.../MainActivity.kt`).

**Needs:** a JDK (17 or newer), the Android SDK with platform 36, and `adb`
(`brew install --cask android-platform-tools`). Point Gradle at the SDK once:

```bash
echo "sdk.dir=$HOME/Library/Android/sdk" > android/local.properties
```

**Build** (first run downloads Gradle and the Android build plugins):

```bash
cd android && ./gradlew assembleDebug
```

The APK lands in `android/app/build/outputs/apk/debug/app-debug.apk`.

**Install and start** on a tablet with USB debugging on:

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

```bash
adb shell am start -n info.nexttrainhome.app/.MainActivity
```

**Update:** bump `versionCode` in `android/app/build.gradle.kts`, build, and run
the same `adb install -r`. The debug build is signed with this Mac's debug key
(`~/.android/debug.keystore`); an APK built on another machine has a different
key, so uninstall first (`adb uninstall info.nexttrainhome.app`).

Runs on Android 9 and later (`minSdk 28`), which covers Fire OS 7 and
LineageOS 18.1. To point the app at another address, change `SITE_URL` in
`android/app/build.gradle.kts`.

### Quieting Fire OS on the tablet

The wall tablet is a Fire HD 8 (2020) on Fire OS 7.3.3.1. `android/tools/deamazon.sh`
turns Amazon's content apps, Alexa and some ad and usage-reporting services off
for the main profile, without uninstalling anything:

```bash
android/tools/deamazon.sh disable
```

```bash
android/tools/deamazon.sh restore
```

Fire OS refuses to disable its own launcher, lock-screen ads and core metrics
services over adb, so the Amazon home screen stays. Other profiles on the tablet
(including Amazon Kids) are not touched.

## Weather panel

The panel under the alerts shows conditions at the selected station: temperature, feels-like, sky, precipitation, wind speed and direction, and today's high and low. Below that, a strip alternates every 12 seconds between the next 6 hours and the next 4 days; tapping Hourly or Daily keeps that view.

Data comes from [Open-Meteo](https://open-meteo.com), which is free for non-commercial use and needs no API key. `/api/weather` rounds coordinates to about 1 km and caches each answer for 15 minutes, so the app makes at most 96 upstream requests a day per station however many screens are open (the free limit is 10,000 a day).
