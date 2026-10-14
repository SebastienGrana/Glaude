#!/usr/bin/env sh
# Lance Claude Code avec le canal Discord du Bombé (2e bot).
# Même plugin que glaude, mais son propre dossier (jeton, accès)
# et le style de sortie « Le Bombé » (bombe.settings.json).
# Arguments en plus passés à claude, ex. : ./bombe.sh --resume
here=$(dirname "$0")
GLAUDE_ACTIVE=1 DISCORD_STATE_DIR="$HOME/.claude/channels/bombe" \
  exec claude --dangerously-load-development-channels plugin:glaude@glaude-local \
  --settings "$here/bombe.settings.json" "$@"
