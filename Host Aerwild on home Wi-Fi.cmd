@echo off
title Aerwild - hosting on home Wi-Fi
cd /d "%~dp0"
echo People on the same Wi-Fi can join using the address shown below. Close this window to end it.
echo If Windows asks about the firewall, allow private networks only.
node server.mjs --open --lan
pause
