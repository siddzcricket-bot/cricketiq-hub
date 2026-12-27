import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { parseSocialPost, articleBlocks } from '../features/articles/social-embeds.ts'
import { adDocument, selectAdUnit } from '../features/ads/config.ts'

test('official X embed snippets produce only a validated post URL', () => {
  assert.deepEqual(
    parseSocialPost(
      '<blockquote><a href="https://twitter.com/cricket/status/123456?ref_src=test">Post</a></blockquote><script src="https://platform.twitter.com/widgets.js"></script>',
    ),
    { platform: 'X', url: 'https://x.com/cricket/status/123456' },
  )
  assert.equal(parseSocialPost('https://x.com.evil.example/a/status/123'), null)
  assert.equal(parseSocialPost('https://x.com/a'), null)
})
test('Facebook iframe and SDK snippets decode public posts, not arbitrary HTML', () => {
  const url = 'https://www.facebook.com/Cricket/posts/123456'
  assert.deepEqual(parseSocialPost('<div class="fb-post" data-href="' + url + '"></div>'), {
    platform: 'Facebook',
    url,
  })
  assert.deepEqual(
    parseSocialPost(
      '<iframe src="https://www.facebook.com/plugins/post.php?href=' +
        encodeURIComponent(url) +
        '&amp;width=500"></iframe>',
    ),
    { platform: 'Facebook', url },
  )
  assert.equal(
    parseSocialPost(
      '<iframe src="https://www.facebook.com/plugins/post.php?href=https%3A%2F%2Fevil.example"></iframe>',
    ),
    null,
  )
})
test('embeds preserve ordering and ignore fenced code examples', () => {
  const marker = '[[embed:https://x.com/cricket/status/123]]'
  assert.deepEqual(articleBlocks('First\n\n' + marker + '\n\nLast'), [
    { markdown: 'First\n' },
    { post: { platform: 'X', url: 'https://x.com/cricket/status/123' } },
    { markdown: '\nLast' },
  ])
  assert.deepEqual(articleBlocks('```\n' + marker + '\n```'), [
    { markdown: '```\n' + marker + '\n```' },
  ])
})
test('Adsterra can delete the global configuration after reading it', () => {
  const code = adDocument('desktop').match(/<script>(.*?)<\/script>/)?.[1]
  assert.ok(code)
  const context = vm.createContext({})
  vm.runInContext('window = globalThis; ' + code, context)
  assert.equal(vm.runInContext('atOptions.width', context), 728)
  assert.equal(vm.runInContext('"use strict"; delete window.atOptions', context), true)
  assert.equal(vm.runInContext('typeof window.atOptions', context), 'undefined')
  assert.equal(selectAdUnit('home', 728), 'desktop')
  assert.equal(selectAdUnit('home', 320), 'mobile')
})

test('Instagram posts and reels accept official permalinks and iframe snippets', () => {
  assert.deepEqual(
    parseSocialPost(
      '<blockquote class="instagram-media" data-instgrm-permalink="https://www.instagram.com/reel/Cricket_1/?utm_source=ig_embed"><script src="https://www.instagram.com/embed.js"></script></blockquote>',
    ),
    { platform: 'Instagram', url: 'https://www.instagram.com/reel/Cricket_1/' },
  )
  assert.deepEqual(
    parseSocialPost('<iframe src="https://www.instagram.com/p/Cricket_2/embed/"></iframe>'),
    { platform: 'Instagram', url: 'https://www.instagram.com/p/Cricket_2/' },
  )
  assert.equal(parseSocialPost('https://instagram.com.evil.example/p/Cricket_2/'), null)
  assert.equal(parseSocialPost('https://www.instagram.com/profile/'), null)
})

test('generic embeds normalize trusted public sources and reject unsafe or private sources', () => {
  const youtube = {
    platform: 'Embed',
    provider: 'YouTube',
    layout: 'video',
    url: 'https://www.youtube-nocookie.com/embed/abcdefghijk',
  }
  assert.deepEqual(
    parseSocialPost(
      '<iframe width="560" src="https://www.youtube.com/embed/abcdefghijk?autoplay=1" onload="alert(1)"></iframe>',
    ),
    youtube,
  )
  assert.deepEqual(parseSocialPost('https://youtu.be/abcdefghijk'), youtube)
  assert.deepEqual(parseSocialPost('https://player.vimeo.com/video/12345'), {
    platform: 'Embed',
    provider: 'Vimeo',
    layout: 'video',
    url: 'https://player.vimeo.com/video/12345',
  })
  assert.deepEqual(parseSocialPost('https://public.flourish.studio/visualisation/123/'), {
    platform: 'Embed',
    provider: 'Flourish',
    layout: 'document',
    url: 'https://public.flourish.studio/visualisation/123/embed',
  })
  assert.deepEqual(parseSocialPost('https://datawrapper.dwcdn.net/abc12/3/'), {
    platform: 'Embed',
    provider: 'Datawrapper',
    layout: 'document',
    url: 'https://datawrapper.dwcdn.net/abc12/3/',
  })
  assert.deepEqual(
    parseSocialPost('https://docs.google.com/spreadsheets/d/e/abc_123/pubhtml?gid=0&token=private'),
    {
      platform: 'Embed',
      provider: 'Google Docs',
      layout: 'document',
      url: 'https://docs.google.com/spreadsheets/d/e/abc_123/pubhtml?gid=0',
    },
  )
  for (const unsafe of [
    '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
    '<iframe src="javascript:alert(1)"></iframe>',
    '<iframe src="https://localhost/admin"></iframe>',
    '<script src="https://evil.example/widget.js"></script>',
    'https://www.youtube.com.evil.example/embed/abcdefghijk',
    'https://docs.google.com/spreadsheets/d/private-id/edit',
    'https://www.youtube.com@evil.example/embed/abcdefghijk',
  ])
    assert.equal(parseSocialPost(unsafe), null)
  assert.deepEqual(articleBlocks('Before\n\n[[embed:' + youtube.url + ']]\n\nAfter'), [
    { markdown: 'Before\n' },
    { post: youtube },
    { markdown: '\nAfter' },
  ])
})
