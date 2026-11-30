@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo OC 星球 Demo 已启动：http://127.0.0.1:5173/
echo 这个窗口开着网页才能访问，关掉窗口服务就停了。
start "" http://127.0.0.1:5173/
python -m http.server 5173 --bind 127.0.0.1
pause
