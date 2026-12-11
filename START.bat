@echo off
cd /d "%~dp0"
if not exist node_modules\ffmpeg-static call npm install
call npm start
