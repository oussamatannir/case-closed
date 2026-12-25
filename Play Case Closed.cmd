@echo off
setlocal
pushd "%~dp0" || exit /b 1
if exist "%~dp0CaseClosed.exe" (
    "%~dp0CaseClosed.exe" %*
) else (
    wsl.exe -d Ubuntu --cd "%~dp0." -- bash ./run.sh %*
)
set "result=%errorlevel%"
popd
if "%~1"=="" pause
exit /b %result%
