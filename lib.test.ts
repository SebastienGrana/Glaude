import { describe, expect, test } from 'bun:test'
import {
  answersWithoutMention,
  apiChannelKey,
  barePatchRefusal,
  classifyApiPath,
  collectModalFields,
  componentLabel,
  mapTextContent,
  modalLabels,
  oneLine,
  resolveMentions,
  type Person,
} from './lib'

const people: Person[] = [
  { id: '111', username: 'gabrielcapellibassili', globalName: 'Gabriel' },
  { id: '222', username: 'velp_', globalName: 'Velp' },
  { id: '333', username: 'laurence.a', globalName: 'Laurence Amethyste' },
]

describe('resolveMentions', () => {
  test('known names become real mentions', () => {
    expect(resolveMentions('@Gabriel et @velp_ : voilà', people)).toBe('<@111> et <@222> : voilà')
  })
  test('first word of a display name works, case-insensitive', () => {
    expect(resolveMentions('merci @laurence', people)).toBe('merci <@333>')
  })
  test('trailing punctuation stays outside the mention', () => {
    expect(resolveMentions('Bravo @Gabriel.', people)).toBe('Bravo <@111>.')
  })
  test('unknown names, emails and @everyone stay text', () => {
    expect(resolveMentions('@Jeff, ada@x.fr, @everyone', people)).toBe('@Jeff, ada@x.fr, @everyone')
  })
  test('code spans are left alone', () => {
    expect(resolveMentions('`@Gabriel` puis @Gabriel', people)).toBe('`@Gabriel` puis <@111>')
  })
  test('an already formed mention is untouched', () => {
    expect(resolveMentions('<@111>', people)).toBe('<@111>')
  })
  test('an ambiguous name stays text', () => {
    const twins: Person[] = [
      { id: '1', username: 'a', globalName: 'Sam Durand' },
      { id: '2', username: 'b', globalName: 'Sam Martin' },
    ]
    expect(resolveMentions('@Sam', twins)).toBe('@Sam')
  })
})

describe('collectModalFields', () => {
  test('reads every input type from a label-based modal', () => {
    const components = [
      { type: 18, id: 1, component: { type: 4, id: 2, custom_id: 'avis', value: 'ok pour moi' } },
      { type: 18, id: 3, component: { type: 3, id: 4, custom_id: 'choix', values: ['a', 'b'] } },
      { type: 18, id: 5, component: { type: 21, id: 6, custom_id: 'radio', value: null } },
      { type: 18, id: 7, component: { type: 22, id: 8, custom_id: 'jours', values: [] } },
      { type: 18, id: 9, component: { type: 23, id: 10, custom_id: 'like', value: true } },
      { type: 18, id: 11, component: { type: 19, id: 12, custom_id: 'pj', values: ['900'] } },
      { type: 18, id: 13, component: { type: 5, id: 14, custom_id: 'qui', values: ['111'] } },
      { type: 10, id: 15 },
    ]
    const resolved = {
      attachments: { '900': { filename: 'plan.png', size: 2048, content_type: 'image/png' } },
      users: { '111': { username: 'gabrielcapellibassili', global_name: 'Gabriel' } },
    }
    const fields = collectModalFields(components, resolved)
    expect(fields.map(f => [f.custom_id, f.shown])).toEqual([
      ['avis', 'ok pour moi'],
      ['choix', 'a, b'],
      ['radio', '(vide)'],
      ['jours', '(rien)'],
      ['like', 'oui'],
      ['pj', 'plan.png (image/png, 2KB)'],
      ['qui', 'Gabriel (<@111>)'],
    ])
  })
  test('reads the old action-row layout', () => {
    const components = [{ type: 1, components: [{ type: 4, custom_id: 'note', value: 'x' }] }]
    expect(collectModalFields(components)).toEqual([{ custom_id: 'note', type: 4, value: 'x', shown: 'x' }])
  })
})

describe('labels', () => {
  test('modalLabels reads Label text and old Text Input labels', () => {
    const modal = {
      custom_id: 'm',
      title: 'Avis',
      components: [
        { type: 18, label: 'Ton avis', component: { type: 4, custom_id: 'avis', style: 2 } },
        { type: 1, components: [{ type: 4, custom_id: 'old', label: 'Ancien' }] },
      ],
    }
    expect([...modalLabels(modal)]).toEqual([['avis', 'Ton avis'], ['old', 'Ancien']])
  })
  test('componentLabel finds a button inside a container', () => {
    const tree = [{ type: 17, components: [{ type: 1, components: [{ type: 2, custom_id: 'ok', label: 'Accepter', emoji: { name: '✅' } }] }] }]
    expect(componentLabel(tree, 'ok')).toBe('✅ Accepter')
    expect(componentLabel(tree, 'absent')).toBeUndefined()
  })
})

describe('mapTextContent', () => {
  test('rewrites content and text displays only', () => {
    const out = mapTextContent(
      { content: 'a', components: [{ type: 17, components: [{ type: 10, content: 'b' }, { type: 2, label: 'c' }] }] },
      s => s.toUpperCase(),
    )
    expect(out).toEqual({ content: 'A', components: [{ type: 17, components: [{ type: 10, content: 'B' }, { type: 2, label: 'c' }] }] })
  })
})

describe('classifyApiPath', () => {
  test('channel paths', () => {
    expect(classifyApiPath('/channels/12/pins')).toEqual({ kind: 'channel', channelId: '12', bare: false })
    expect(classifyApiPath('/channels/12')).toEqual({ kind: 'channel', channelId: '12', bare: true })
  })
  test('guild and command paths', () => {
    expect(classifyApiPath('/guilds/5/roles')).toEqual({ kind: 'guild', guildId: '5' })
    expect(classifyApiPath('/applications/7/guilds/5/commands')).toEqual({ kind: 'commands', applicationId: '7', guildId: '5' })
  })
  test('everything else is refused', () => {
    for (const p of ['/users/@me', 'channels/12', '/channels/12/../../users', '/applications/7/commands', '/webhooks/1/x'])
      expect(classifyApiPath(p).kind).toBe('refused')
  })
})

test('oneLine flattens and cuts', () => {
  expect(oneLine('a\nb', 10)).toBe('a ⏎ b')
  expect(oneLine('abcdefghijkl', 5)).toBe('abcd…')
})

describe('apiChannelKey', () => {
  test('a text channel is checked by its own id', () => {
    expect(apiChannelKey({ id: '10', type: 0, parentId: '5', textBased: true, thread: false })).toBe('10')
  })
  test('a thread is checked by its parent', () => {
    expect(apiChannelKey({ id: '11', type: 11, parentId: '10', textBased: true, thread: true })).toBe('10')
  })
  test('a forum is checked by its own id, though not text-based', () => {
    expect(apiChannelKey({ id: '20', type: 15, parentId: '5', textBased: false, thread: false })).toBe('20')
  })
  test('a media channel is checked like a forum', () => {
    expect(apiChannelKey({ id: '21', type: 16, parentId: null, textBased: false, thread: false })).toBe('21')
  })
  test('a category is refused', () => {
    expect(apiChannelKey({ id: '5', type: 4, parentId: null, textBased: false, thread: false })).toBeUndefined()
  })
})

describe('barePatchRefusal', () => {
  test('a forum post can be pinned', () => {
    expect(barePatchRefusal({ flags: 2 }, true)).toBeNull()
  })
  test('a forum post can get its tags changed', () => {
    expect(barePatchRefusal({ applied_tags: ['1'] }, true)).toBeNull()
  })
  test('anything else on a forum post is refused', () => {
    expect(barePatchRefusal({ flags: 2, name: 'x' }, true)).toMatch(/name/)
  })
  test('a channel that is not a forum post is refused', () => {
    expect(barePatchRefusal({ flags: 2 }, false)).toMatch(/channel itself/)
  })
  test('a body that is not an object is refused', () => {
    expect(barePatchRefusal(undefined, true)).toMatch(/object/)
  })
})

describe('answersWithoutMention', () => {
  test('a post carrying a question tag reaches the bot', () => {
    expect(answersWithoutMention(['7', '9'], ['9'])).toBe(true)
  })
  test('a post without the tag still needs a mention', () => {
    expect(answersWithoutMention(['7'], ['9'])).toBe(false)
  })
  test('no question tag configured means mention as before', () => {
    expect(answersWithoutMention(['9'], undefined)).toBe(false)
  })
  test('a message outside a forum post has no tags', () => {
    expect(answersWithoutMention(undefined, ['9'])).toBe(false)
  })
})
