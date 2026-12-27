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
