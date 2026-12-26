@echo off
title Aerwild - hosting for friends
cd /d "%~dp0"
echo This makes a temporary public link to the game on this PC. Close this window to end it.
node server.mjs --open --tunnel
pause
