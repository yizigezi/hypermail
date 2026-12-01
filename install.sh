#!/bin/bash
set -e
npm run build:prod
amr_file=$(ls *.amr | head -n1)
if [ -z "$amr_file" ]; then echo 'No AMR package produced'; exit 1; fi
base_name="${amr_file%%.*}"
adb push "$amr_file" /userdisk/Favorite/
adb shell "miniapp_cli uninstall $base_name" || true
adb shell "miniapp_cli install /userdisk/Favorite/$amr_file"
adb shell "miniapp_cli start $base_name"
rm -f *.amr
