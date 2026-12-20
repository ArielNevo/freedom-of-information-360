@echo off
rem Double click: opens the site on this computer. Nothing is installed, no server is needed.
rem "start.cmd server" runs a small local server instead (PowerShell), at http://localhost:8360/
setlocal
set "HERE=%~dp0"
if not exist "%HERE%app\index.html" goto notready
if not exist "%HERE%app\assets" goto notready
if /i "%~1"=="server" goto server

echo Opening the site from:
echo   %HERE%app\index.html
if defined FOI360_NO_BROWSER goto done
reg query "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe" >nul 2>nul && (start "" msedge "%HERE%app\index.html" & goto done)
reg query "HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe" >nul 2>nul && (start "" msedge "%HERE%app\index.html" & goto done)
reg query "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe" >nul 2>nul && (start "" chrome "%HERE%app\index.html" & goto done)
start "" "%HERE%app\index.html"
goto done

:server
if not exist "%HERE%server\start-windows.ps1" goto notready
powershell -NoProfile -ExecutionPolicy Bypass -File "%HERE%server\start-windows.ps1"
if errorlevel 1 (
  echo.
  echo The small server did not start. PowerShell may be blocked on this computer.
  echo The site also opens without a server: double click start.cmd, or app\index.html
)
pause
goto :eof

:notready
echo.
echo  The folder is not complete here:
echo    %HERE%
echo.
echo  If you opened it from inside a ZIP file, Windows took out only this one file.
echo  Close this window, right click the ZIP file and choose "Extract All".
echo  Then open the extracted folder and double click start.cmd there.
echo  (A downloaded folder may come as several ZIP files: extract all of them into the same folder.)
echo.
pause
exit /b 1

:done
endlocal
