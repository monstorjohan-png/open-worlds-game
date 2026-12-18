@echo off
rem العوالم المفتوحة — تشغيل الموقع محليًا بنقرة واحدة
cd /d "%~dp0"
start "" /b python -m http.server 8000
timeout /t 2 >nul
start "" http://localhost:8000
