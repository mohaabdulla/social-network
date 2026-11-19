@echo off
setlocal EnableExtensions

rem go-sqlite3 needs CGO and a C compiler. Keep these settings local to this run.
where go.exe >nul 2>&1
if errorlevel 1 (
    echo Go was not found. Install Go and reopen your terminal.
    exit /b 1
)

where gcc.exe >nul 2>&1
if not errorlevel 1 goto compiler_ready

if exist "C:\msys64\ucrt64\bin\gcc.exe" (
    set "PATH=C:\msys64\ucrt64\bin;%PATH%"
    goto compiler_ready
)
if exist "C:\msys64\mingw64\bin\gcc.exe" (
    set "PATH=C:\msys64\mingw64\bin;%PATH%"
    goto compiler_ready
)

echo GCC was not found. Install an MSYS2 UCRT64 C compiler, or add your GCC bin directory to PATH.
exit /b 1

:compiler_ready
set "CGO_ENABLED=1"
set "CC=gcc"
cd /d "%~dp0"
if errorlevel 1 exit /b 1

go run .\server.go
set "run_status=%errorlevel%"
endlocal & exit /b %run_status%
