@echo off
setlocal
title Institutional Trading Terminal // MetaTrader 5 bridge
cd /d "%~dp0"
echo.
echo   Institutional Trading Terminal
echo   MetaTrader 5 bridge. It reads prices and never places orders.
echo.

rem Windows has a "python" that only opens the Microsoft Store. So every candidate must really run.
set "PY="
for %%P in ("py -3" "python" "python3") do (
    if not defined PY (
        %%~P -c "import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)" >nul 2>nul && set "PY=%%~P"
    )
)
if not defined PY (
    echo   Python was not found on this computer.
    echo   Get it from https://www.python.org/downloads/windows/
    echo   and tick "Add python.exe to PATH" on the first page of the setup.
    echo   Then start this file again.
    echo.
    pause
    exit /b 1
)

%PY% -c "import MetaTrader5" >nul 2>nul
if errorlevel 1 (
    echo   The free Python package MetaTrader5 is missing. It comes from the makers of MetaTrader.
    choice /c YN /m "  Install it now from pypi.org"
    if errorlevel 2 exit /b 1
    %PY% -m pip install --upgrade MetaTrader5
    if errorlevel 1 (
        echo.
        echo   The package could not be installed.
        echo   If the text above says "No matching distribution", your Python is too new for it.
        echo   Then install an older Python 3 next to it and start this file again.
        echo.
        pause
        exit /b 1
    )
)

set "TERMINAL_BAT=1"
%PY% mt5_bridge.py
echo.
pause
