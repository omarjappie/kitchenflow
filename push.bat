@echo off
cd /d C:\Temp\kf
echo === Checking files ===
dir *.js *.json
echo.
echo === Git status ===
git status
echo.
echo === Adding all files ===
git add -A
echo.
echo === Committing ===
git commit -m "Add PDF plan reader + AI cutting list feature"
echo.
echo === Pushing to GitHub ===
git push origin main
echo.
echo === DONE ===
pause