# Recherche du 2026-10-12 — formulaires Discord pour glaude

But : que le bot glaude (Claude Code branché sur Discord) puisse utiliser
tout ce que Discord offre : boutons, menus, modales, mentions, réponses,
réactions, fils, sondages…

## 1. Le point de départ : le plugin officiel

- Plugin `discord@claude-plugins-official` **0.0.4**, un seul fichier
  `server.ts` (900 lignes), discord.js **14.25.1**, @discordjs/builders 1.13.1.
- Source : `anthropics/claude-plugins-official`, `external_plugins/discord`,
  commit `b78ac49cdc6b3d7b61c4439470e311f4291265b1`, licence Apache-2.0.
- Il savait déjà poser des **boutons**, mais seulement pour les demandes
  de permission (Allow / Deny) : `server.ts:491` et `server.ts:747` de la
  version d'origine.
- Claude n'avait que 5 outils : `reply` (texte + fichiers), `react`,
  `edit_message`, `fetch_messages`, `download_attachment`.

## 2. Les défauts vus dans le salon (historique du 2026-10-12)

| Défaut | Cause dans le code d'origine |
|---|---|
| Un `@Gabriel` reste du texte | Discord exige `<@identifiant>` ; `fetch_messages` ne donnait pas les identifiants des membres |
| Une réponse (clic droit → Répondre) au bot perd son contexte | le message entrant ne disait pas à quel message il répondait |
| Le bot ne relit pas les réactions | aucun outil ne les lisait ; `fetch_messages` ne les montrait pas |
| Pas de vrais boutons de vote | `reply` n'acceptait que du texte |

## 3. Ce que dit la doc Discord

Sources officielles, lues le 2026-10-12 :
- [Component Reference](https://docs.discord.com/developers/components/reference)
- [Receiving and Responding](https://docs.discord.com/developers/interactions/receiving-and-responding)

### Les composants

| Type | Nom | Où |
|---|---|---|
| 1 | Action Row | message |
| 2 | Button | message (pas en modale) |
| 3 | String Select | message, modale |
| 4 | Text Input | modale |
| 5–8 | User / Role / Mentionable / Channel Select | message, modale |
| 9 | Section | message |
| 10 | Text Display | message, modale |
| 11–14 | Thumbnail, Media Gallery, File, Separator | message |
| 17 | Container | message |
| 18 | Label | modale |
| 19 | File Upload | modale |
| 21 | Radio Group | modale |
| 22 | Checkbox Group | modale |
| 23 | Checkbox | modale |

Limites citées :
- `custom_id` : « a string of 1 to 100 characters ».
- Boutons : « Up to 5 contextually grouped » par Action Row.
- Menu : « max 25 » options.
- Message : « up to 40 total components ».
- Text Input : « min 1, max 4000 » caractères.
- Label : « max 45 characters ».
- File Upload : « max 10 » fichiers.
- Radio Group : options « min 2, max 10 ».
- Checkbox Group : options « min 1, max 10 ».
- Drapeau `IS_COMPONENTS_V2` (`1 << 15`) : « Once a message has been sent with
  this flag, it can't be removed from that message. »

### Les délais

- « you must send an initial response within 3 seconds of receiving the event ».
- « Interaction tokens are valid for 15 minutes ».
- Réponse `MODAL` (type 9) : « Not available for MODAL_SUBMIT and PING
  interactions ». Une modale s'ouvre donc après un clic (bouton, menu) ou une
  commande slash, jamais depuis un message ni depuis une autre modale.

### Ce que renvoie une modale validée

Tous les champs ont la même forme : un `custom_id`, puis `value` (texte, radio,
case à cocher) ou `values` (menus, groupe de cases, fichiers). Les fichiers et
membres choisis arrivent dans `data.resolved`. Un lecteur générique suffit.

## 4. Ce que ça impose à glaude

- Claude met plus de 3 secondes à répondre : **il ne peut pas ouvrir une
  modale au moment du clic**.
- Donc Claude **prépare la modale à l'avance** (outil `send`, paramètre
  `modals`), le serveur la garde, et l'ouvre seul au clic.
- Les clics, choix et modales validées reviennent à Claude comme un message
  reçu, avec un `interaction_id` valable 15 minutes pour répondre en privé.

## 5. Ce que dit la doc Claude Code sur les canaux

Sources officielles, lues le 2026-10-12 :
[Channels](https://code.claude.com/docs/en/channels) et
[Channels reference](https://code.claude.com/docs/en/channels-reference).

- « During the preview, `--channels` only accepts plugins from an
  Anthropic-maintained allowlist ».
- Une copie à nous n'y est pas : elle se lance avec
  `--dangerously-load-development-channels plugin:<nom>@<marketplace>`,
  en session interactive (un écran de confirmation s'affiche).
- Les clés de `meta` : « letters, digits, and underscores only ». Une clé
  avec un tiret est jetée sans bruit.

## 6. Les options écartées

| Option | Pourquoi écartée |
|---|---|
| Modifier le plugin dans le cache | effacé à la prochaine mise à jour |
| Un 2ᵉ bot à part, même jeton | deux programmes reçoivent le même clic |
| Les builders discord.js pour tout | la version installée n'a pas Radio / Checkbox ; le JSON brut de l'API couvre tout |
