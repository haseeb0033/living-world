@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || goto :missing
if not exist ".venv\Scripts\python.exe" (
    py -3.12 -m venv .venv || goto :missing
)
".venv\Scripts\python.exe" -c "import pydantic, langgraph.graph" >nul 2>&1
if errorlevel 1 (
    ".venv\Scripts\python.exe" -m pip install -r requirements.txt || goto :failed
)
if not exist "mohalla\world\world.py" .venv\Scripts\python.exe scripts\setup.py || goto :failed
if not exist "node_modules" call npm ci || goto :failed
if not exist "dist\index.html" call npm run build || goto :failed
echo Open http://localhost:3000/ when the server starts.
call npm start
if errorlevel 1 goto :failed
exit /b 0
:missing
echo Install Node.js 22.12 or later and Python 3.12 with the Python launcher.
:failed
echo See README.md for installation steps.
pause
exit /b 1
