@echo off
setlocal
pushd "%~dp0" || exit /b 1
where go >nul 2>nul || (
  echo Go 1.26 or newer is required on the development computer.
  popd
  exit /b 1
)
set "CGO_ENABLED=0"
set "GOOS=windows"
set "GOARCH=amd64"
set "GOTELEMETRY=off"
set "GOTOOLCHAIN=local"
set "OUT=dist\RAYA"
for /f "usebackq delims=" %%D in (`powershell -NoProfile -Command "(Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')"`) do set "BUILD_DATE=%%D"
if not exist "%OUT%\licenses" mkdir "%OUT%\licenses" || goto fail
if not exist "%OUT%\examples" mkdir "%OUT%\examples" || goto fail
if exist "build\windows\raya.rc" if exist "build\windows\raya.ico" if exist "C:\mingw64\bin\windres.exe" (
  "C:\mingw64\bin\windres.exe" -O coff -I "build\windows" -i "build\windows\raya.rc" -o "rsrc_windows_amd64.syso" || goto fail
)
go build -mod=readonly -trimpath -ldflags "-s -w -X main.version=0.19.2 -X main.buildDate=%BUILD_DATE%" -o "%OUT%\RAYA.exe" . || goto fail
if exist "..\README.md" copy /Y "..\README.md" "%OUT%\README.md" >nul || goto fail
if exist "..\docs\README-FA.txt" copy /Y "..\docs\README-FA.txt" "%OUT%\README-FA.txt" >nul || goto fail
if exist "..\docs\README-FA.txt" copy /Y "..\docs\README-FA.txt" "%OUT%\README_FA.md" >nul || goto fail
if exist "..\docs\CHANGELOG.md" copy /Y "..\docs\CHANGELOG.md" "%OUT%\CHANGELOG.md" >nul || goto fail
if exist "..\docs\project\REDESIGN.md" copy /Y "..\docs\project\REDESIGN.md" "%OUT%\REDESIGN.md" >nul || goto fail
if exist "..\docs\project\TEST_REPORT.md" copy /Y "..\docs\project\TEST_REPORT.md" "%OUT%\TEST_REPORT.md" >nul || goto fail
if exist "..\licenses\Vazirmatn-OFL.txt" copy /Y "..\licenses\Vazirmatn-OFL.txt" "%OUT%\licenses\Vazirmatn-OFL.txt" >nul || goto fail
if exist "..\licenses\bootstrap-icons-MIT.txt" copy /Y "..\licenses\bootstrap-icons-MIT.txt" "%OUT%\licenses\bootstrap-icons-MIT.txt" >nul || goto fail
if exist "vendor\github.com\coder\websocket\LICENSE.txt" copy /Y "vendor\github.com\coder\websocket\LICENSE.txt" "%OUT%\licenses\coder-websocket.txt" >nul || goto fail
if exist "vendor\github.com\skip2\go-qrcode\LICENSE" copy /Y "vendor\github.com\skip2\go-qrcode\LICENSE" "%OUT%\licenses\go-qrcode.txt" >nul || goto fail
"%OUT%\RAYA.exe" -print-defaults > "%OUT%\examples\config.sample.json" || goto fail
copy /Y "..\licenses\*.txt" "%OUT%\licenses\" >nul || goto fail
copy /Y "web\gsap-LICENSE.txt" "%OUT%\licenses\" >nul || goto fail
echo Built %OUT%\RAYA.exe
popd
exit /b 0

:fail
echo Build or packaging failed.
popd
exit /b 1
