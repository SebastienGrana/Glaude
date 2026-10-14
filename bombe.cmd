@echo off
rem Lance Claude Code avec le canal Discord du Bombe (2e bot).
rem Meme plugin que glaude, mais son propre dossier (jeton, acces)
rem et le style de sortie "Le Bombe" (bombe.settings.json).
rem Arguments en plus passes a claude, ex. : bombe.cmd --resume
set GLAUDE_ACTIVE=1
set DISCORD_STATE_DIR=%USERPROFILE%\.claude\channels\bombe
claude --dangerously-load-development-channels plugin:glaude@glaude-local --settings "%~dp0bombe.settings.json" %*
