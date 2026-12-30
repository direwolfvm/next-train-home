#!/usr/bin/env bash
# Turns Amazon's content apps, Alexa, ads and usage reporting off (or back on)
# for the tablet's main profile only. Nothing is uninstalled: `restore` undoes it.
#
#   android/tools/deamazon.sh disable
#   android/tools/deamazon.sh restore
#   android/tools/deamazon.sh status
#
# Fire OS refuses to disable some packages ("protected package"); those are
# reported and left alone. Kids profiles, parental controls, the Appstore,
# Silk, Settings and system updates are deliberately not on the list.
set -u

PACKAGES=(
  # Amazon content apps
  com.amazon.kindle                  # Kindle
  com.amazon.avod                    # Prime Video
  com.amazon.mp3                     # Amazon Music
  com.amazon.photos                  # Amazon Photos
  com.audible.application.kindle     # Audible
  com.amazon.windowshop              # Amazon Shopping
  com.amazon.imdb.tv.mobile.app      # Freevee
  com.amazon.weather                 # Weather
  com.amazon.ags.app                 # Amazon GameCircle
  com.amazon.csapp                   # Help
  com.amazon.kor.demo                # store demo mode
  com.kingsoft.office.amz            # WPS Office
  com.amazon.tv.ottssocompanionapp   # Fire TV sign-in companion
  # Alexa
  com.amazon.dee.app
  com.amazon.alexa.multimodal.gemini
  # Ads and recommendations
  com.amazon.kindle.kso              # lock-screen ads
  com.amazon.advertisingidsettings
  com.amazon.kindle.unifiedSearch
  # Usage and crash reporting
  com.amazon.client.metrics
  com.amazon.device.metrics
  com.amazon.wirelessmetrics.service
  com.amazon.device.crashmanager
  com.amazon.device.logmanager
  com.amazon.dp.logger
)

case "${1:-}" in
  disable) verb=(pm disable-user --user 0) ;;
  restore) verb=(pm enable --user 0) ;;
  status)
    adb shell pm list packages -d --user 0 | sed 's/^package:/disabled: /' | sort
    exit 0 ;;
  *) echo "usage: $0 disable|restore|status" >&2; exit 2 ;;
esac

for pkg in "${PACKAGES[@]}"; do
  out=$(adb shell "${verb[@]}" "$pkg" 2>&1 </dev/null | head -1 | tr -d '\r')
  case "$out" in
    *"new state"*) echo "ok       $pkg" ;;
    *protected*)   echo "refused  $pkg (protected by Fire OS)" ;;
    *)             echo "skipped  $pkg: $out" ;;
  esac
done
