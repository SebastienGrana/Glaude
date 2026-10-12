#!/usr/bin/env sh
# Lance Claude Code avec le canal Discord glaude.
# Seule la session lancée ici connecte le bot (GLAUDE_ACTIVE=1).
# Arguments en plus passés à claude, ex. : ./glaude.sh --continue
GLAUDE_ACTIVE=1 exec claude --dangerously-load-development-channels plugin:glaude@glaude-local "$@"
