@echo off
title PokeDle - Servidor Local
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado. Instale o Node.js para executar o jogo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Instalando dependencias pela primeira vez...
  call npm.cmd install
  if errorlevel 1 (
    echo [ERRO] Falha ao instalar dependencias.
    pause
    exit /b 1
  )
)

echo Iniciando o PokeDle em http://localhost:5173 ...
echo Pressione Ctrl+C para encerrar o servidor quando terminar de jogar.
echo.
call npm.cmd run dev -- --open --port 5173

if errorlevel 1 (
  echo.
  echo [ERRO] O servidor foi encerrado com erro.
  pause
)
