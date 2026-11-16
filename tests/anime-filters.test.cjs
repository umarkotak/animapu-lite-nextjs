const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { transformSync } = require('next/dist/build/swc')

function loadModule(file, mocks = {}, globals = {}) {
  const filename = path.join(__dirname, '..', file)
  const { code } = transformSync(fs.readFileSync(filename, 'utf8'), {
    filename,
    jsc: { parser: { syntax: 'ecmascript', jsx: true }, transform: { react: { runtime: 'automatic' } } },
    module: { type: 'commonjs' },
  })
  const module = { exports: {} }
  vm.runInNewContext(code, {
    module, exports: module.exports,
    require: (name) => name in mocks ? mocks[name] : require(name),
    process, URLSearchParams, ...globals,
  }, { filename })
  return module.exports.default
}

function filterLinks(capabilities, specialFilter = '') {
  const Link = () => null
  const Header = loadModule('components/HomeHeader.js', {
    react: { useState: () => [capabilities, () => {}], useEffect: () => {} },
    'next/router': { useRouter: () => ({ query: { tab: 'anime', special_filter: specialFilter } }) },
    'next/link': Link,
    '@/apis/AnimapuApi': {},
    '@/components/layouts/UserDropdown': () => null,
    'lucide-react': {},
  })
  const links = []
  function visit(node) {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) return node.forEach(visit)
    if (node.type === Link && node.props.href?.pathname === '/home') links.push(node.props)
    visit(node.props?.children)
  }
  visit(Header({ activeMedia: 'anime', animeSource: 'kuramanime' }))
  return links
}

test('Completed and All are independently gated by capabilities', () => {
  assert.equal(filterLinks([]).length, 1)
  const completed = filterLinks([{ get_completed: true, get_all: false }], 'completed')
  assert.equal(completed.length, 2)
  assert.equal(completed[1].href.query.special_filter, 'completed')
  assert.equal(completed[1]['aria-current'], 'page')
  assert.equal(completed[1].href.query.tab, 'anime')
  assert.equal(completed[0].href.query.special_filter, undefined)
  const all = filterLinks([{ get_completed: false, get_all: true }], 'all')
  assert.equal(all.length, 2)
  assert.equal(all[1].href.query.special_filter, 'all')
  assert.equal(filterLinks([{ get_completed: true, get_all: true }]).length, 3)
})

test('Anime API forwards filter, page, source and cancellation', async () => {
  const calls = []
  const api = loadModule('apis/AnimapuApi.js', { uuid: { v4: () => 'test' } }, {
    fetch: async (url, options) => { calls.push({ url, options }); return { ok: true } },
  })
  api.GenHeaders = () => ({})
  const signal = new AbortController().signal
  for (const filter of ['', 'completed', 'all']) {
    await api.GetLatestAnime({ anime_source: 'kuramanime', page: 2, special_filter: filter, signal })
    const call = calls.at(-1)
    const url = new URL(call.url)
    assert.equal(url.pathname, '/animes/kuramanime/latest')
    assert.equal(url.searchParams.get('page'), '2')
    assert.equal(url.searchParams.get('special_filter'), filter || null)
    assert.equal(call.options.signal, signal)
  }
  await api.GetAnimeCapabilities({ anime_source: 'otakudesu', signal })
  assert.equal(new URL(calls.at(-1).url).pathname, '/animes/otakudesu/capabilities')
})

test('Changing filters resets pagination and ignores stale responses', async () => {
  const requests = []
  const effects = []
  const state = ['kuramanime', [], false, true, '']
  let hookIndex = 0
  const query = { special_filter: '' }
  let onScroll
  const api = {
    GetLatestAnime: (params) => new Promise((resolve) => requests.push({ params, resolve })),
  }
  const Latest = loadModule('pages/anime/latest.js', {
    react: {
      useState: () => {
        const index = hookIndex++
        return [state[index], (value) => { state[index] = typeof value === 'function' ? value(state[index]) : value }]
      },
      useEffect: (effect) => effects.push(effect),
    },
    'next/router': { useRouter: () => ({ isReady: true, query }) },
    '@/apis/AnimapuApi': api,
    '@/components/ChangeAnimeSourceModalOnly': () => null,
    '@/components/ui/card': {},
    '@/components/ui/button': {},
    '@/components/AnimeCard': () => null,
    '@/components/AnimeCardBar': () => null,
  }, {
    AbortController,
    window: {
      scrollY: 0, innerHeight: 1000,
      addEventListener: (_, callback) => { onScroll = callback },
      removeEventListener: () => {},
    },
    document: { documentElement: { scrollHeight: 1500 } },
    requestAnimationFrame: (callback) => { queueMicrotask(callback); return 1 },
    cancelAnimationFrame: () => {},
  })
  const flush = () => new Promise((resolve) => setImmediate(resolve))
  function render() {
    hookIndex = 0
    effects.length = 0
    Latest({ contentOnly: true })
    return effects[1]()
  }
  const cleanup = render()
  assert.equal(requests[0].params.page, 1)
  requests[0].resolve({ ok: true, json: async () => ({ data: [{ id: 'latest' }] }) })
  await flush()
  onScroll()
  await flush()
  assert.equal(requests[1].params.page, 2)
  cleanup()
  assert.equal(requests[1].params.signal.aborted, true)
  query.special_filter = 'completed'
  const cleanupCompleted = render()
  assert.equal(requests[2].params.page, 1)
  assert.equal(requests[2].params.special_filter, 'completed')
  requests[2].resolve({ ok: true, headers: { get: () => "true" }, json: async () => ({ data: [] }) })
  requests[1].resolve({ ok: true, json: async () => ({ data: [{ id: 'stale' }] }) })
  await flush()
  assert.equal(state[1].length, 0)
  assert.equal(requests[3].params.page, 2)
  requests[3].resolve({ ok: true, json: async () => ({ data: [] }) })
  await flush()
  onScroll()
  await flush()
  assert.equal(requests.length, 4)
  cleanupCompleted()
})

function findElements(node, predicate, result = []) {
  if (!node || typeof node !== 'object') return result
  if (Array.isArray(node)) {
    node.forEach((child) => findElements(child, predicate, result))
    return result
  }
  if (predicate(node)) result.push(node)
  findElements(node.props?.children, predicate, result)
  return result
}

test('Anime NSFW toggle is admin-only and saves through anime tags API', async () => {
  const Button = () => null
  const calls = []
  const updates = []
  let hookIndex = 0
  let isAdmin = true
  let tags = []
  let saveOK = true
  const Drawer = loadModule('components/HistoryDrawer.js', {
    react: {
      useEffect: () => {},
      useState: () => [[{ episodes: [] }, tags, isAdmin, false][hookIndex++], () => {}],
    },
    'next/link': () => null,
    'lucide-react': {},
    'react-toastify': { toast: { info: () => {}, error: () => {} } },
    '@/components/ui/button': { Button },
    '@/components/ui/drawer': { Drawer: () => null, DrawerContent: () => null },
    '@/apis/AnimapuApi': {
      PutAnimeTags: async (params) => {
        calls.push(params)
        return { status: saveOK ? 200 : 500, json: async () => ({ data: { tags: params.mode === 'add' ? ['nsfw:true'] : [] } }) }
      },
      PutMangaTags: () => { throw new Error('Anime tag update used manga API') },
    },
  })
  const history = { media_type: 'anime', source: 'kuramanime', source_id: '5044' }
  function render() {
    hookIndex = 0
    return Drawer({ history, open: true, onTagsChange: (value) => updates.push(value) })
  }
  function nsfwButton(tree) {
    return findElements(tree, (node) => node.type === Button && node.props.children === 'NSFW')[0]
  }
  await nsfwButton(render()).props.onClick()
  assert.equal(calls[0].source, 'kuramanime')
  assert.equal(calls[0].source_id, '5044')
  assert.equal(calls[0].mode, 'add')
  assert.equal(updates[0][0], 'nsfw:true')
  tags = ['nsfw:true']
  await nsfwButton(render()).props.onClick()
  assert.equal(calls[1].mode, 'remove')
  assert.equal(updates[1].length, 0)
  saveOK = false
  await nsfwButton(render()).props.onClick()
  assert.equal(updates.length, 2)
  isAdmin = false
  assert.equal(nsfwButton(render()), undefined)
})

test('Anime history covers blur when tagged NSFW', () => {
  let tags = ['nsfw:true']
  let hookIndex = 0
  const Card = loadModule('components/HistoryCard.js', {
    react: { useEffect: () => {}, useState: () => [[false, tags][hookIndex++], () => {}] },
    'lucide-react': {},
    'date-fns': {},
    '@/components/HistoryDrawer': () => null,
  })
  function cover() {
    hookIndex = 0
    return findElements(Card({ history: { media_type: 'anime', title: 'Anime' } }), (node) => node.type === 'img')[0]
  }
  assert.match(cover().props.className, /blur-md/)
  tags = []
  assert.doesNotMatch(cover().props.className, /blur-md/)
})

test('Marking an anime NSFW closes its drawer and updates the card', () => {
  const Drawer = () => null
  const anime = { source: 'kuramanime', id: '5044', title: 'Anime' }
  const state = [true, []]
  let hookIndex = 0
  let marked
  const Card = loadModule('components/AnimeCard.js', {
    react: {
      useEffect: () => {},
      useState: () => {
        const index = hookIndex++
        return [state[index], (value) => { state[index] = value }]
      },
    },
    'next/link': () => null,
    'next/navigation': {},
    'next/router': {},
    'react-image': {},
    '@/apis/AnimapuApi': {},
    './ui/button': {},
    './ui/badge': {},
    'react-toastify': {},
    'lucide-react': {},
    '@/components/HistoryDrawer': Drawer,
  })
  function render() {
    hookIndex = 0
    return Card({ anime, onMarkNSFW: (value) => { marked = value } })
  }
  const drawer = findElements(render(), (node) => node.type === Drawer)[0]
  drawer.props.onTagsChange(['nsfw:true'])
  assert.equal(marked, anime)
  assert.equal(state[0], false)
  const cover = findElements(render(), (node) => node.type === 'img')[0]
  assert.match(cover.props.className, /blur-md/)
})

test('Home restores Zanix selection and exposes the source drawer', () => {
  const effects = []
  const updates = []
  const SourceDrawer = () => null
  const Home = loadModule('pages/home.js', {
    react: { useState: (value) => [value, (next) => updates.push(next)], useEffect: (effect) => effects.push(effect) },
    'next/dynamic': () => () => null,
    'next/router': { useRouter: () => ({ isReady: true, query: { tab: 'anime' } }) },
    'next/link': () => null,
    'lucide-react': {},
    '@/components/HomeHeader': () => null,
    '@/components/HomeMediaMenu': () => null,
    '@/components/UnifiedHistory': () => null,
    '@/components/ChangeAnimeSourceModalOnly': SourceDrawer,
    '@/apis/AnimapuApi': { GetActiveAnimeSource: () => 'zanix' },
  }, { localStorage: { getItem: () => null } })
  const tree = Home()
  effects[1]()
  assert.ok(updates.includes('zanix'))
  assert.equal(findElements(tree, (node) => node.type === SourceDrawer).length, 1)
  assert.equal(findElements(tree, (node) => node.type === 'button' && node.props.children === 'Change anime source').length, 1)
})

test('Zanix supports iframe defaults, native HLS subtitles, and playback fallback', async () => {
  const HlsPlayer = () => null
  const updates = []
  const refs = []
  const watch = { stream_type: 'iframe', iframe_url: 'https://flixera.test/embed/ani/42/1/sub', stream_options: [{ resolution: 'sub', index: '0', name: 's-1', used: true }] }
  const WatchPromise = loadModule('pages/anime/[anime_source]/detail/[anime_id]/watch/[episode_id].js', {
    react: {
      useRef: () => { const ref = { current: null }; refs.push(ref); return ref },
      useEffect: () => {},
      useState: (value) => [value?.raw_stream_url === '' ? watch : value === false ? true : value, (next) => updates.push(next)],
    },
    'next/dynamic': (loader) => loader(),
    'next/navigation': { useParams: () => ({ anime_source: 'zanix', anime_id: 'test-anime-12', episode_id: '101' }), useSearchParams: () => new URLSearchParams() },
    'next/router': { useRouter: () => ({}) },
    'next/link': () => null,
    'react-image': {},
    'react-player': () => null,
    '@/components/AnimeHlsPlayer': HlsPlayer,
    '@/apis/AnimapuApi': {},
    '@/components/ui/button': {},
    '@/components/ui/drawer': {},
    '@/components/ui/slider': {},
    'lucide-react': {},
    'react-toastify': {},
  })
  const Watch = await WatchPromise
  const tree = Watch()
  const iframe = findElements(tree, (node) => node.type === 'iframe')[0]
  assert.equal(iframe.props.src, watch.iframe_url)
  assert.equal(iframe.props.allowFullScreen, true)
  assert.ok(iframe.props.sandbox.includes('allow-scripts'))
  assert.equal(findElements(tree, (node) => node.props?.['aria-label'] === 'Servers').length, 1)
  assert.equal(findElements(tree, (node) => node.props?.['aria-label'] === 'Pause').length, 0)
  // Only an explicit backend opt-out removes the attribute; old responses stay sandboxed.
  for (const modifier of [true, false, undefined, 'true']) {
    watch.iframe_disable_sandbox = modifier
    const frame = findElements(Watch(), (node) => node.type === 'iframe')[0]
    assert.equal(frame.props.sandbox, modifier === true ? undefined : 'allow-scripts allow-same-origin allow-forms allow-presentation')
  }
  watch.stream_type = 'hls'
  watch.raw_stream_url = 'https://provider.test/p?token=signed'
  watch.subtitles = [{ url: 'https://provider.test/sub.vtt', label: 'English', language: 'en', default: true }]
  const refOffset = refs.length
  const nativeTree = Watch()
  const native = findElements(nativeTree, (node) => node.type === HlsPlayer)[0]
  assert.equal(native.props.src, watch.raw_stream_url)
  assert.equal(native.props.crossOrigin, 'anonymous')
  const track = findElements(native, (node) => node.type === 'track')[0]
  assert.equal(track.props.src, watch.subtitles[0].url)
  assert.equal(track.props.default, true)
  let fatalHandler
  refs[refOffset].current = { currentTime: 100, api: { levels: [], on: (_, callback) => { fatalHandler = callback }, off: () => {} } }
  native.props.onTimeUpdate()
  assert.deepEqual(updates.slice(-2), [100, false])
  for (const event of ['onCanPlay', 'onPlaying', 'onPlay']) {
    native.props[event]()
    assert.equal(updates.at(-1), false, `${event} clears loading`)
  }
  findElements(nativeTree, (node) => node.props?.['aria-label'] === 'Forward 10 seconds')[0].props.onClick({ stopPropagation: () => {} })
  assert.equal(refs[refOffset].current.currentTime, 110)
  native.props.onReady()
  fatalHandler(null, { fatal: true })
  assert.equal(updates.at(-1)(watch).stream_type, 'iframe')
  native.props.onError()
  assert.equal(updates.at(-1)(watch).stream_type, 'iframe')
  native.props.onDurationChange({ currentTarget: { duration: 1477 } })
  assert.equal(updates.at(-1), 1477)
})

test('Source drawer saves Zanix returned by the backend registry', () => {
  const writes = []
  let reloads = 0
  const Drawer = loadModule('components/SourceSelectorDrawer.js', {
    react: { useState: () => [[{ id: 'zanix', title: 'Zanix', language: 'en', status: 'beta', active: true }], () => {}], useEffect: () => {} },
    '@/apis/AnimapuApi': {},
    '@/components/ui/drawer': {},
  }, {
    localStorage: { setItem: (...args) => writes.push(args) },
    window: { location: { reload: () => reloads++ } },
  })
  const tree = Drawer({ mediaType: 'anime', show: true })
  findElements(tree, (node) => node.type === 'button')[0].props.onClick()
  assert.deepEqual(writes, [['ANIMAPU_LITE:ACTIVE_ANIME_SOURCE', 'zanix']])
  assert.equal(reloads, 1)
})


test('Legacy anime source selection migrates to Zanix', () => {
  const writes = []
  const api = loadModule('apis/AnimapuApi.js', { uuid: { v4: () => 'test' } }, {
    window: {}, localStorage: { getItem: () => 'hianime', setItem: (...args) => writes.push(args) },
  })
  assert.equal(api.GetActiveAnimeSource(), 'zanix')
  assert.deepEqual(writes, [['ANIMAPU_LITE:ACTIVE_ANIME_SOURCE', 'zanix']])
})


test('Anime detail and watch requests forward cancellation', async () => {
  const calls = []
  const api = loadModule('apis/AnimapuApi.js', { uuid: { v4: () => 'test' } }, {
    fetch: async (url, options) => { calls.push({ url, options }); return { ok: true } },
  })
  api.GenHeaders = () => ({})
  const signal = new AbortController().signal
  await api.GetAnimeDetail({ anime_source: 'zanix', anime_id: 'one-piece-12', signal })
  await api.GetAnimeWatch({ anime_source: 'zanix', anime_id: 'one-piece-12', episode_id: '101', resolution: '', stream_idx: '', signal })
  assert.equal(new URL(calls[0].url).pathname, '/animes/zanix/detail/one-piece-12')
  assert.equal(new URL(calls[1].url).pathname, '/animes/zanix/watch/one-piece-12/101')
  assert.ok(calls.every((call) => call.options.signal === signal))
})
