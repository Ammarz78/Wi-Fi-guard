@echo off
chcp 65001 >nul
echo ========================================================
echo   بناء ملف تنصيب ويندوز لبرنامج حارس الشبكة (Setup.exe)
echo ========================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [خطأ] لم يتم العثور على Node.js. يرجى تثبيته من https://nodejs.org
  pause
  exit /b 1
)

echo [1/4] تثبيت اعتماديات المشروع...
call npm install
if %errorlevel% neq 0 goto :error

echo.
echo [2/4] تثبيت Electron وأداة التغليف electron-builder...
call npm install -D electron electron-builder cross-env
if %errorlevel% neq 0 goto :error

echo.
echo [3/4] بناء واجهة التطبيق لنظام ويندوز...
set ELECTRON_BUILD=true
call npm run build
if %errorlevel% neq 0 goto :error

echo.
echo [4/4] إنشاء ملف التنصيب Setup.exe والنسخة المحمولة...
call npx electron-builder --win nsis portable
if %errorlevel% neq 0 goto :error

echo.
echo ========================================================
echo   تم البناء بنجاح! ستجد ملفات التنصيب داخل مجلد: release
echo ========================================================
start "" "release"
pause
exit /b 0

:error
echo.
echo [خطأ] حدثت مشكلة أثناء البناء. تحقق من الرسائل أعلاه.
pause
exit /b 1
