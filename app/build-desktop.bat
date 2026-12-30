@echo off
setlocal
pushd "%~dp0" || exit /b 1

where go >nul 2>nul || (
  echo Go 1.26 or newer is required on the development computer.
  popd
  exit /b 1
)

set "WINDRES=C:\mingw64\bin\windres.exe"
if not exist "%WINDRES%" (
  where windres >nul 2>nul && (
    for /f "delims=" %%W in ('where windres') do set "WINDRES=%%W"
  ) || (
    echo windres.exe not found at C:\mingw64\bin\windres.exe or in PATH.
    popd
    exit /b 1
  )
)

if exist "package.json" (
  where npm >nul 2>nul || (
    echo Node.js / npm is required to compile web\_ts into web\dist.
    popd
    exit /b 1
  )
  call npm run build:ui || goto fail
)

if not exist "build\windows\raya.ico" (
  echo Missing build\windows\raya.ico. Generate multi-size icon first.
  goto fail
)

echo Compiling Windows PE resources...
"%WINDRES%" -O coff -I "build\windows" -i "build\windows\raya.rc" -o "rsrc_windows_amd64.syso" || goto fail

set "CGO_ENABLED=0"
set "GOOS=windows"
set "GOARCH=amd64"
set "GOTELEMETRY=off"
set "GOTOOLCHAIN=local"
set "APP_VERSION=0.19.2"
for /f "usebackq delims=" %%D in (`powershell -NoProfile -Command "(Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')"`) do set "BUILD_DATE=%%D"

set "OUT=dist\RAYA-Desktop"
if not exist "%OUT%\licenses" mkdir "%OUT%\licenses" || goto fail
if not exist "%OUT%\examples" mkdir "%OUT%\examples" || goto fail

echo Building RAYA Studio Desktop (Wails v2 + WebView2)...
go build -mod=readonly -tags "desktop,production" -trimpath -ldflags "-H windowsgui -s -w -X main.version=%APP_VERSION% -X main.buildDate=%BUILD_DATE%" -o "%OUT%\RAYA-Studio.exe" . || goto fail

if exist "..\README.md" copy /Y "..\README.md" "%OUT%\README.md" >nul || goto fail
if exist "..\docs\README-FA.txt" copy /Y "..\docs\README-FA.txt" "%OUT%\README-FA.txt" >nul || goto fail
if exist "..\docs\CHANGELOG.md" copy /Y "..\docs\CHANGELOG.md" "%OUT%\CHANGELOG.md" >nul || goto fail
if exist "..\licenses\Vazirmatn-OFL.txt" copy /Y "..\licenses\Vazirmatn-OFL.txt" "%OUT%\licenses\Vazirmatn-OFL.txt" >nul || goto fail
if exist "..\licenses\bootstrap-icons-MIT.txt" copy /Y "..\licenses\bootstrap-icons-MIT.txt" "%OUT%\licenses\bootstrap-icons-MIT.txt" >nul || goto fail
if exist "vendor\github.com\coder\websocket\LICENSE.txt" copy /Y "vendor\github.com\coder\websocket\LICENSE.txt" "%OUT%\licenses\coder-websocket.txt" >nul || goto fail
if exist "vendor\github.com\skip2\go-qrcode\LICENSE" copy /Y "vendor\github.com\skip2\go-qrcode\LICENSE" "%OUT%\licenses\go-qrcode.txt" >nul || goto fail

"%OUT%\RAYA-Studio.exe" -print-defaults > "%OUT%\examples\config.sample.json" || goto fail

copy /Y "..\licenses\*.txt" "%OUT%\licenses\" >nul || goto fail
copy /Y "web\gsap-LICENSE.txt" "%OUT%\licenses\" >nul || goto fail
echo Checking desktop binary metadata...
"%OUT%\RAYA-Studio.exe" -version || goto fail

echo Built %OUT%\RAYA-Studio.exe
popd
exit /b 0

:fail
echo Desktop build or packaging failed.
popd
exit /b 1
