# glaude — le canal Discord de Claude Code, enrichi

Copie du plugin officiel `discord@claude-plugins-official` **0.0.4**
(licence Apache-2.0), modifiée le 2026-10-12 pour que le bot puisse utiliser
tout ce que Discord offre. Pourquoi et comment :
[docs/recherche-2026-10-12.md](docs/recherche-2026-10-12.md).

## Ce qui change par rapport à l'officiel

| Avant | Maintenant |
|---|---|
| `@Gabriel` restait du texte | devient une vraie mention `<@id>` si le nom est connu |
| une réponse (clic droit → Répondre) perdait son contexte | le message reçu dit à quel message il répond, avec un extrait |
| pas de boutons pour Claude | outil `send` : boutons, menus, embeds, sondages, composants v2 |
| pas de formulaires | modales armées à l'avance, ouvertes par le serveur au clic |
| les clics n'arrivaient pas à Claude | clics, choix, formulaires et commandes slash arrivent comme des messages |
| réactions illisibles | outil `get_reactions` (et votes des sondages) |
| — | `respond_interaction` : réponse privée à celui qui a cliqué |
| — | `list_members` : les personnes connues et leur `<@id>` |
| — | `discord_api` : appel brut, limité aux salons autorisés (fils, épingles…) |

## Lancer

Une copie n'est pas sur la liste officielle des canaux : elle se lance avec
le drapeau de développement, en session interactive (un écran demande de
confirmer).

Depuis le dossier du dépôt (`<dépôt>` = là où tu l'as cloné) :

```sh
<dépôt>\glaude.cmd            # Windows (PowerShell ou cmd)
<dépôt>/glaude.sh             # Git Bash, Linux, macOS
<dépôt>\glaude.cmd --continue # reprendre la dernière conversation
```

Le lanceur pose `GLAUDE_ACTIVE=1`. Seule cette session connecte le bot :
l'app de bureau lance le plugin dans **chaque** session, et plusieurs
connexions sur le même jeton se disputeraient le même clic.

⚠️ Désactiver le plugin officiel `discord@claude-plugins-official`, pour la
même raison.

La configuration (jeton, liste d'accès) reste dans
`~/.claude/channels/discord/` : rien à refaire. Le serveur y ajoute
`people.json` (annuaire des mentions) et `forms.json` (formulaires armés).

## Le 2e bot : le Bombé (facultatif)

⚠️ Réglage personnel de l'auteur, **inutile pour une première installation**.
Le style « Le Bombé » (`~/.claude/output-styles/Bombe.md`) n'est pas dans ce
dépôt : sans lui, `bombe.settings.json` ne change rien d'utile. Pour un 2e bot
à toi, copie ces fichiers et mets ton propre style.

Même plugin, deuxième bot Discord (son nom, son avatar, son jeton), qui
répond avec le style de sortie « Le Bombé ».

```sh
<dépôt>\bombe.cmd             # Windows (PowerShell ou cmd)
<dépôt>/bombe.sh              # Git Bash, Linux, macOS
```

- Le lanceur pose `DISCORD_STATE_DIR=~/.claude/channels/bombe` : jeton
  (`.env`), liste d'accès (`access.json`), annuaire et formulaires à part.
  Les deux bots peuvent tourner en même temps.
- Il passe `--settings bombe.settings.json` (`outputStyle: "Le Bombé"`),
  qui l'emporte sur le style réglé par le projet (essayé le 2026-10-14).
- Les skills `/glaude:configure` et `/glaude:access` suivent
  `DISCORD_STATE_DIR` (réglé le 2026-10-14) : lancés depuis la session du
  Bombé, ils écrivent dans `~/.claude/channels/bombe/` ; sinon dans
  `~/.claude/channels/discord/`. Ils disent quel dossier ils ont touché.
- ⚠️ Lancés du même dossier, les deux bots partagent l'historique :
  `--continue` peut reprendre la conversation de l'autre. Préférer
  `--resume` et choisir la bonne.

## Contrôler

```sh
bun test          # fonctions pures de lib.ts
bunx tsc -p .     # types
```

---

## English summary

**glaude** is a fork of the official `discord@claude-plugins-official` plugin
(0.0.4, Apache-2.0, Copyright Anthropic, PBC), extended so the bot can use
more of what Discord offers: real `<@id>` mentions, reply context, buttons,
selects, modals, polls, reactions, slash commands, and a gated raw REST tool.

To use it:

1. Install [Bun](https://bun.sh) and clone this repo.
2. Follow the setup steps below (create a bot, invite it, install the plugin,
   give it your token). Your token stays in `~/.claude/channels/discord/.env`,
   never in the repo.
3. Disable the official `discord@claude-plugins-official` plugin: two copies on
   the same token fight over each click.
4. Start Claude Code with `glaude.sh` (Git Bash, Linux, macOS) or `glaude.cmd`
   (Windows). The script sets `GLAUDE_ACTIVE=1` and the development-channel
   flag. Only that session connects the bot.

`bombe.*` is the author's optional second-bot setup; ignore it at first.
Run `bun test` and `bunx tsc -p .` to check the code.

---

*Ci-dessous, la documentation d'origine (en anglais).*

# Discord

Connect a Discord bot to your Claude Code with an MCP server.

When the bot receives a message, the MCP server forwards it to Claude and provides tools to reply, react, and edit messages.

## Prerequisites

- [Bun](https://bun.sh) — the MCP server runs on Bun. Install with `curl -fsSL https://bun.sh/install | bash`.

## Quick Setup
> Default pairing flow for a single-user DM bot. See [ACCESS.md](./ACCESS.md) for groups and multi-user setups.

**1. Create a Discord application and bot.**

Go to the [Discord Developer Portal](https://discord.com/developers/applications) and click **New Application**. Give it a name.

Navigate to **Bot** in the sidebar. Give your bot a username.

Scroll down to **Privileged Gateway Intents** and enable **Message Content Intent** — without this the bot receives messages with empty content.

**2. Generate a bot token.**

Still on the **Bot** page, scroll up to **Token** and press **Reset Token**. Copy the token — it's only shown once. Hold onto it for step 5.

**3. Invite the bot to a server.**

Discord won't let you DM a bot unless you share a server with it.

Navigate to **OAuth2** → **URL Generator**. Select the `bot` scope. Under **Bot Permissions**, enable:

- View Channels
- Send Messages
- Send Messages in Threads
- Read Message History
- Attach Files
- Add Reactions

Integration type: **Guild Install**. Copy the **Generated URL**, open it, and add the bot to any server you're in.

> For DM-only use you technically need zero permissions — but enabling them now saves a trip back when you want guild channels later.

**4. Install the plugin.**

These are Claude Code commands — run `claude` to start a session first.

Install the plugin:
```
/plugin marketplace add <path to your clone of this repo>
/plugin install glaude@glaude-local
```

**5. Give the server the token.**

```
/glaude:configure MTIz...
```

Writes `DISCORD_BOT_TOKEN=...` to `~/.claude/channels/discord/.env`. You can also write that file by hand, or set the variable in your shell environment — shell takes precedence.

> To run multiple bots on one machine (different tokens, separate allowlists), point `DISCORD_STATE_DIR` at a different directory per instance.

**6. Relaunch with the channel flag.**

The server won't connect without this — exit your session and start a new one:

```sh
claude --dangerously-load-development-channels plugin:glaude@glaude-local
```

**7. Pair.**

With Claude Code running from the previous step, DM your bot on Discord — it replies with a pairing code. If the bot doesn't respond, make sure your session is running with `--channels`. In your Claude Code session:

```
/glaude:access pair <code>
```

Your next DM reaches the assistant.

**8. Lock it down.**

Pairing is for capturing IDs. Once you're in, switch to `allowlist` so strangers don't get pairing-code replies. Ask Claude to do it, or `/glaude:access policy allowlist` directly.

## Access control

See **[ACCESS.md](./ACCESS.md)** for DM policies, guild channels, mention detection, delivery config, skill commands, and the `access.json` schema.

Quick reference: IDs are Discord **snowflakes** (numeric — enable Developer Mode, right-click → Copy ID). Default policy is `pairing`. Guild channels are opt-in per channel ID.

## Tools exposed to the assistant

| Tool | Purpose |
| --- | --- |
| `reply` | Send to a channel. Takes `chat_id` + `text`, optionally `reply_to` (message ID) for native threading and `files` (absolute paths) for attachments — max 10 files, 25MB each. Auto-chunks; files attach to the first chunk. Returns the sent message ID(s). |
| `react` | Add an emoji reaction to any message by ID. Unicode emoji work directly; custom emoji need `<:name:id>` form. |
| `edit_message` | Edit a message the bot previously sent. Useful for "working…" → result progress updates. Only works on the bot's own messages. |
| `fetch_messages` | Pull recent history from a channel (oldest-first). Capped at 100 per call. Each line includes the message ID so the model can `reply_to` it; messages with attachments are marked `+Natt`. Discord's search API isn't exposed to bots, so this is the only lookback. |
| `download_attachment` | Download all attachments from a specific message by ID to `~/.claude/channels/discord/inbox/`. Returns file paths + metadata. Use when `fetch_messages` shows a message has attachments. |
| `send` | (glaude) Raw Discord Create Message JSON: buttons, selects, embeds, polls, components v2. `modals` arms forms opened by a click; `ack` sets the private note shown on click. |
| `respond_interaction` | (glaude) Answer a click / form / slash command privately within 15 minutes, or fill a command's "thinking…" message. |
| `get_reactions` | (glaude) Who reacted with what, and poll votes. |
| `list_members` | (glaude) Known people and their `<@id>`. |
| `discord_api` | (glaude) Gated raw REST: allowlisted channels, read-only guild routes, this bot's guild commands. |

Inbound messages trigger a typing indicator automatically — Discord shows
"botname is typing…" while the assistant works on a response.

## Attachments

Attachments are **not** auto-downloaded. The `<channel>` notification lists
each attachment's name, type, and size — the assistant calls
`download_attachment(chat_id, message_id)` when it actually wants the file.
Downloads land in `~/.claude/channels/discord/inbox/`.

Same path for attachments on historical messages found via `fetch_messages`
(messages with attachments are marked `+Natt`).
