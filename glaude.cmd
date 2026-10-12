@echo off
rem Lance Claude Code avec le canal Discord glaude.
rem Seule la session lancee ici connecte le bot (GLAUDE_ACTIVE=1).
rem Arguments en plus passes a claude, ex. : glaude.cmd --continue
set GLAUDE_ACTIVE=1
claude --dangerously-load-development-channels plugin:glaude@glaude-local %*
