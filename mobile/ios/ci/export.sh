#!/bin/bash
# Signs the archive for the App Store with Apple's cloud-managed certificate, and uploads it when asked.
#   export.sh export|upload <archive> <folder>     KEY_FILE, APPLE_API_KEY_ID, APPLE_API_ISSUER_ID from the environment
set -euo pipefail
P="$RUNNER_TEMP/options-$1.plist"
cat > "$P" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>$1</string>
  <key>teamID</key><string>AZ3TTRD5PW</string>
  <key>signingStyle</key><string>automatic</string>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
PLIST
xcodebuild -exportArchive -archivePath "$2" -exportPath "$3" -exportOptionsPlist "$P" -allowProvisioningUpdates \
  -authenticationKeyPath "$KEY_FILE" -authenticationKeyID "$(echo "$APPLE_API_KEY_ID" | xargs)" -authenticationKeyIssuerID "$(echo "$APPLE_API_ISSUER_ID" | xargs)" \
  > "$RUNNER_TEMP/$1.log" 2>&1 || { grep -vE "^\s*$" "$RUNNER_TEMP/$1.log" | tail -50; exit 1; }
grep -E "SUCCEEDED|Upload" "$RUNNER_TEMP/$1.log" | sort -u | tail -5
