// 検証。node verify.mjs（音は出さない）。スマホ縦3サイズ × 全画面 × Chromium/WebKit、会話の噛み合い、分岐、稼ぎ方、罠、英語、OGP
import './mute-auto.mjs'  // テスト中は絶対に音を出さない（playwright を無音に差し替え）
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
import { chromium, webkit } from 'playwright'
import { spawn, execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
const ROOT = import.meta.dirname
mkdirSync(ROOT + '/shots', { recursive: true })
const PORT = Number(process.env.VPORT) || 5865
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 400))
const URL0 = `http://localhost:${PORT}/`
let pass = 0, fail = 0
const results = []
async function t(name, fn) {
  try { const r = await fn(); if (r === false) throw new Error('false'); pass++; results.push(`ok   ${name}${r && r !== true ? '  ' + JSON.stringify(r) : ''}`) }
  catch (e) { fail++; results.push(`FAIL ${name}  ${e.message.split('\n')[0]}`) }
}
const expect = (c, msg) => { if (!c) throw new Error(msg) }
async function open(browser, opts = {}) {
  const ctx = await browser.newContext({ locale: 'ja-JP', viewport: { width: 390, height: 844 }, ...opts })
  await muteContext(ctx)
  await ctx.addInitScript(() => { try { localStorage.clear() } catch (e) {} })
  const p = await ctx.newPage(); p.errs = []
  p.on('pageerror', e => p.errs.push('pageerror ' + e.message))
  p.on('console', m => { if (m.type() === 'error') p.errs.push('console ' + m.text()) })
  p.on('requestfailed', r => { if (!/fonts\.(googleapis|gstatic)/.test(r.url())) p.errs.push('reqfail ' + r.url()) })
  await p.goto(URL0); await p.waitForFunction(() => window.__hcReady, null, { timeout: 15000 }); await p.waitForTimeout(450)
  return p
}
const VIEWS = '#vTitle:not([hidden]) *,#vPlay:not([hidden]) *,#vEnd:not([hidden]) *,#menu:not([hidden]) *,#stop:not([hidden]) *,#raid:not([hidden]) *,#say:not([hidden]) *,#how:not([hidden]) *,#call:not([hidden]) #callBig,#call:not([hidden]) #callSub'
const overflow = p => p.evaluate(sel => {
  const W = document.documentElement.clientWidth, bad = []
  for (const el of document.querySelectorAll(sel)) {
    if (el.closest('[hidden]') || (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true }))) continue
    if (el.id === 'stopImg' || el.id === 'sayImg' || el.closest('svg')) continue
    const r = el.getBoundingClientRect(); if (r.width && (r.right > W + 2 || r.left < -2)) bad.push((el.id || el.className || el.tagName) + ':' + Math.round(r.left) + '-' + Math.round(r.right))
  }
  return { sw: document.documentElement.scrollWidth, W, bad: bad.slice(0, 5) }
}, VIEWS)
const fit = q => q.evaluate(() => {
  const H = innerHeight, de = document.documentElement, over = []
  if (de.scrollHeight > H + 1) over.push('page:' + de.scrollHeight)
  for (const el of document.querySelectorAll('button,a,#slip')) { if (el.closest('[hidden]') || !(el.offsetParent || el.getBoundingClientRect().width)) continue; const r = el.getBoundingClientRect(); if (!r.width) continue; if (r.bottom > H + 1 || r.top < -1) over.push((el.id || el.className) + ':' + Math.round(r.top) + '-' + Math.round(r.bottom)) }
  // 名刺（返事）の文字が名刺からはみ出していない
  for (const el of document.querySelectorAll('#cards .card')) if (el.scrollHeight > el.clientHeight + 1) over.push('card-text:' + el.textContent)
  // 吹き出しが名刺に重なっていない
  const b = document.querySelector('#bubble'), h = document.querySelector('#hand')
  if (b && !b.hidden && !b.closest('[hidden]') && b.getBoundingClientRect().bottom > h.getBoundingClientRect().top - (document.querySelector('#clue').hidden ? 0 : document.querySelector('#clue').offsetHeight) + 1) over.push('bubble-on-hand')
  return { H, over: over.slice(0, 6) }
})
// 画面に同時に出ている文（ボタン以外）を数える。2つまで
const textCount = q => q.evaluate(() => ['#bubble', '#clue', '#stopLine', '#raidText', '#callBig'].filter(s => { const e = document.querySelector(s); return e && !e.closest('[hidden]') && !e.hidden && e.textContent.trim() }).length)
const variance = (p, sel) => p.evaluate(sel => {
  const c = document.querySelector(sel), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
  let s = 0, s2 = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 13) { const v = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; s += v; s2 += v * v; n++ }
  return Math.round(s2 / n - (s / n) ** 2)
}, sel)
const run = (q, n) => q.evaluate(n => HC.dbg.step(n), n)
const toTurn = async q => { for (let i = 0; i < 900; i++) { const s = await q.evaluate(() => { HC.dbg.step(10); return HC.state() }); if (s.phase === 'turn' && s.mode === 'play') return s; if (s.mode === 'end' || s.mode === 'raid') return s } throw new Error('turn に届かない') }
const SIZES = [[360, 640, 'small'], [390, 844, 'phone'], [430, 932, 'big']]

// 全画面を巡る（同じ手順を Chromium と WebKit で）
async function walk(q, tag, name, shotPrefix) {
  const chk = async (v) => {
    const f = await fit(q), o = await overflow(q), n = await textCount(q)
    await t(`${tag} ${name} ${v}: 一画面・はみ出しなし・文字2つまで`, async () => { expect(!f.over.length && o.sw <= o.W && !o.bad.length && n <= 2, JSON.stringify({ f, o, n })) })
    if (shotPrefix) await q.screenshot({ path: `${ROOT}/shots/${shotPrefix}-${v}.png` })
  }
  await chk('title')
  await q.click('#bHow'); await chk('how'); await q.click('#howBtn')
  await q.click('#bStart'); await q.evaluate(() => HC.dbg.pause(true)); await chk('intro')
  await q.click('#bSaySkip'); await toTurn(q); await chk('play')
  // 一番長い返事の並ぶ一歩でも名刺に収まる
  await q.evaluate(() => { const t = HC.G.tb, all = [...HC.T.HELLO, ...HC.T.TOPICS.flat(), ...HC.T.CLOSE]; const lg = document.documentElement.lang, L = n => Math.max(...n.o.map(o => (lg === 'ko' ? window.HKO[o.t.ja] : lg === 'zh' ? window.HZH[o.t.ja] : o.t[lg] || o.t.ja).length)); const node = all.reduce((a, n) => L(n) > L(a) ? n : a); t.choices = null; HC.G.tb.node = node; HC.setLang(document.documentElement.lang) })
  await chk('longest')
  await q.evaluate(() => HC.openMenu()); await chk('menu'); await q.evaluate(() => HC.closeMenu())
  // 事件（状況の一行が出る元カレ・横から入る店長の母・連打）
  await q.evaluate(() => HC.forceEvent('ex', 'alone')); await run(q, 30); await chk('event-ex'); await q.evaluate(() => HC.dbg.step(400)); await toTurn(q)
  await q.evaluate(() => HC.forceEvent('mom')); await run(q, 30); await chk('event-mom'); await q.evaluate(() => HC.dbg.step(400)); await toTurn(q)
  await q.evaluate(() => HC.forceEvent('spill')); await run(q, 30); await chk('event-spill'); await q.evaluate(() => HC.dbg.step(400)); await toTurn(q)
  await q.evaluate(() => { const t = HC.G.tb; t.mood = 95; t.walletYen = 1500000; t.tier = 2; HC.offerBottle() })
  await run(q, 90); await q.waitForTimeout(50); await run(q, 60); await q.waitForTimeout(400); await chk('call')
  await q.evaluate(() => HC.callEnd()); await toTurn(q)
  await q.evaluate(() => HC.ura('love')); await q.waitForTimeout(250); await chk('stop')
  await q.evaluate(() => HC.stopOk()); await toTurn(q)
  await q.evaluate(() => HC.ura('tsuke')); await run(q, 150); await q.waitForTimeout(250); await chk('raid')
  await q.evaluate(() => HC.result()); await run(q, 130); await q.waitForTimeout(100); await chk('end')
  await t(`${tag} ${name} エラーなし`, async () => { expect(!q.errs.length, q.errs.join('|')) })
}

await t('会話・事件データの検算（1歩に5つの型が1つずつ／字数／英語／どの本音にも手がかり2つ以上）', async () => {
  const out = execFileSync(process.execPath, ['tools/dialogue.mjs'], { cwd: ROOT, encoding: 'utf8' }); return out.trim()
})

const browser = await chromium.launch(MUTE_LAUNCH)
const p = await open(browser)
await t('起動時にエラーが出ない', async () => { expect(p.errs.length === 0, p.errs.join('|')) })
await t('読み込み画面が消える', async () => { await p.waitForTimeout(500); expect(await p.evaluate(() => document.querySelector('#loading').hidden), 'loading') })
await t('ブラウザの拡大が起きない（viewport・ピンチ・Ctrl+ホイール・Ctrl+プラス）', async () => {
  const r = await p.evaluate(() => {
    const vp = document.querySelector('meta[name=viewport]').content
    const g = new Event('gesturestart', { cancelable: true }); document.dispatchEvent(g)
    const w = new WheelEvent('wheel', { ctrlKey: true, deltaY: -10, bubbles: true, cancelable: true }); window.dispatchEvent(w)
    const k = new KeyboardEvent('keydown', { key: '+', ctrlKey: true, bubbles: true, cancelable: true }); window.dispatchEvent(k)
    return { vp, gesture: g.defaultPrevented, wheel: w.defaultPrevented, key: k.defaultPrevented, ta: getComputedStyle(document.documentElement).touchAction, us: getComputedStyle(document.body).userSelect }
  })
  expect(/user-scalable=no/.test(r.vp) && r.gesture && r.wheel && r.key && r.ta === 'manipulation' && r.us === 'none', JSON.stringify(r))
})
await t('OGP 一式があり、og.png は 1200x630', async () => {
  const r = await p.evaluate(() => ['og:title', 'og:description', 'og:image', 'og:url', 'og:type'].map(k => !!document.querySelector(`meta[property="${k}"]`)).concat(!!document.querySelector('meta[name="twitter:card"]')))
  expect(r.every(Boolean), JSON.stringify(r))
  const size = await p.evaluate(() => new Promise(res => { const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight]); i.onerror = () => res(null); i.src = 'og.png' }))
  expect(size && size[0] === 1200 && size[1] === 630, JSON.stringify(size))
})
await t('locale ja-JP で日本語', async () => { expect(await p.evaluate(() => document.documentElement.lang === 'ja' && document.querySelector('#bStart').textContent === '入店する'), 'lang') })
await t('privacy.html へのリンクが押せる高さ', async () => {
  await p.click('#bHow'); const r = await p.evaluate(() => { const a = document.querySelector('#howBody a'); return { h: a.getBoundingClientRect().height, href: a.getAttribute('href') } }); await p.click('#howBtn'); expect(r.h >= 38 && r.href === 'privacy.html', JSON.stringify(r))
})
await t('?v= がそろっている（index.html の script・og・game.js の import と画像）', async () => {
  const r = await p.evaluate(async () => { const h = await (await fetch('index.html')).text(), g = await (await fetch('game.js')).text(); const vs = [...h.matchAll(/\.(?:js|webp|png)\?v=(\d+)/g), ...g.matchAll(/\.js\?v=(\d+)/g), ...g.matchAll(/const V = '\?v=(\d+)'/g)].map(m => m[1]); return [...new Set(vs)] })
  expect(r.length === 1, JSON.stringify(r)); return r
})
await p.evaluate(() => { HC.dbg.pause(true); localStorage.setItem('jh_tut_i', '1'); localStorage.setItem('jh_tut', '1'); localStorage.setItem('jh_played', '1') })
const fresh = (seed, guest, o = {}) => p.evaluate(([s, g, o]) => { HC.start(s, { skipIntro: true, guest: g, ...o }); return true }, [seed, guest, o])
const pickI = (q, f) => q.evaluate(f => { const s = HC.state(), i = s.grades.findIndex((g, i) => (new Function('g', 'st', 'return ' + f))(g, s.styles[i])); HC.choose(i); return { i, s } }, f)
const toTurnNoEv = async q => { for (let i = 0; i < 900; i++) { const s = await q.evaluate(() => { HC.dbg.step(10); const s = HC.state(); if (s.mode === 'event' && s.ev.state === 'on') { if (s.ev.kind === 'two') HC.choose(s.ev.opts.indexOf(HC.evCorrect(HC.G.ev, HC.G.tb))); else if (s.ev.shown) for (let k = 0; k < 9; k++) HC.choose(0) } return HC.state() }); if (s.phase === 'turn' && s.mode === 'play') return s; if (s.mode === 'end' || s.mode === 'raid') return s } throw new Error('turn に届かない') }

await t('[推理] 同じ一言でも、本音が違えば当たりの返事が変わる', async () => {
  const r = await p.evaluate(() => { const node = HC.T.HELLO[0], hits = {}; for (const w of HC.T.WANTS) { const t = HC.buildPlay(3, 'g1', { want: w }); hits[w] = node.o.find(o => o.st === t.want).t.ja } return hits })
  expect(new Set(Object.values(r)).size === 5, JSON.stringify(r)); return r
})
await t('[推理] 3択には毎回、本音の返事がちょうど1つ。ほかの2つは別の型（全客・2つの種で通し）', async () => {
  const bad = []; let n = 0
  for (const k of await p.evaluate(() => HC.T.GUESTS.map(g => g.k))) for (const seed of [1, 2]) {
    await fresh(seed, k)
    for (let i = 0; i < 14; i++) {
      const s = await toTurnNoEv(p); if (s.mode !== 'play') break
      // Dayun のフリースタイルは「韻を踏んだ返し（r）がちょうど1つ・ほか2つは x」
      const free = s.kind === 'free' || s.kind === 'kanojo', hits = s.styles.filter(st => st === (free ? 'r' : s._want)).length, cardsOk = s.cards.every(c => s.texts.includes(c)), bub = s.gag === 'oji' ? /^ほ/.test(s.bubble) && s.clue.includes(s.line) : s.bubble === s.line
      if (hits !== 1 || (s.kind === 'free' ? s.styles.filter(st => st === 'x').length !== 2 : new Set(s.styles).size !== 3) || !cardsOk || !bub) bad.push(`${k}:${s.line}:${s.styles}`); n++
      await p.evaluate(() => { const s = HC.state(); HC.choose(Math.random() < .7 ? s.grades.indexOf('H') : s.grades.indexOf('M')) })
    }
  }
  expect(!bad.length, bad.slice(0, 4).join(' / ')); return { turns: n }
})
await t('[推理] 卓の持ち物2つを重ねると本音が1つに絞れ、しぐさも本音を指す（全客×80回のくじ）', async () => {
  const r = await p.evaluate(() => { const bad = []; let n = 0; for (const g of HC.T.GUESTS) for (let s = 1; s <= 80; s++) { const t = HC.buildPlay(s, g.k); let w = [...'ljpqs']; for (const k of t.items) w = w.filter(x => HC.T.ITEMS[k].w.includes(x)); n++; if (t.items.length !== 2 || w.length !== 1 || w[0] !== t.want) bad.push(g.k + s + ':' + t.items) } return { n, bad: bad.slice(0, 3) } })
  expect(!r.bad.length, JSON.stringify(r.bad))
  await fresh(5, 'g4'); const s = await toTurnNoEv(p); expect(s.gestW && s.gestW.includes(s._want), JSON.stringify(s.gestW)); return { plays: r.n }
})
await t('[推理] 本音は毎回くじ。同じ客でも回によって違う本音になる', async () => {
  const r = await p.evaluate(() => { const o = {}; for (const g of HC.T.GUESTS) { const s = new Set(); for (let i = 1; i <= 40; i++) s.add(HC.buildPlay(i, g.k).want); o[g.k] = s.size === g.wants.length ? s.size : 'NG' + s.size } return o })
  expect(Object.values(r).every(n => typeof n === 'number' && n >= 3), JSON.stringify(r)); return r
})
await t('[推理] 口調では当たりが分からない（一番丁寧そうな札が当たりの割合が半分未満）', async () => {
  const r = await p.evaluate(() => { const polite = t => (t.match(/です|ます|ください|ましょう|ませ/g) || []).length * 100 + t.length; let hit = 0, n = 0
    const steps = [...HC.T.HELLO, ...HC.T.TOPICS.flat(), ...HC.T.CLOSE]
    for (let s = 1; s <= 300; s++) { const t = HC.buildPlay(s, 'g1', { want: 'ljpqs'[s % 5] }); for (const node of steps) { const hitO = node.o.find(o => o.st === t.want), rest = t.shuffle(node.o.filter(o => o !== hitO)).slice(0, 2), c = [hitO, ...rest]; let b = 0; c.forEach((o, i) => { if (polite(o.t.ja) > polite(c[b].t.ja)) b = i }); if (b === 0) hit++; n++ } }
    return +(hit / n).toFixed(2) })
  expect(r < 0.5, String(r)); return { toneHitRate: r }
})
await t('[推理] 外すと冷めた一言が本音のヒントになり、当たると笑う', async () => {
  await fresh(7, 'g5', { want: 'q' }); await toTurnNoEv(p)
  const a = await p.evaluate(() => { const s = HC.state(); HC.choose(s.grades.indexOf('M')); return { b: document.querySelector('#bubble').textContent, cold: HC.T.COLD.q.map(c => c.ja), face: HC.G.tb.reactFx.kind } })
  expect(a.cold.includes(a.b) && a.face === 'c', JSON.stringify(a))
  await toTurnNoEv(p); const b = await p.evaluate(() => { const s = HC.state(), m = HC.G.tb.mood; HC.choose(s.grades.indexOf('H')); return { d: HC.G.tb.mood - m, face: HC.G.tb.reactFx.kind } })
  expect(b.d === 14 && b.face === 'h', JSON.stringify(b))
})
await t('[推理] 卓の物を押すと説明が出る', async () => {
  await fresh(2, 'g1'); await toTurnNoEv(p)
  const r = await p.evaluate(() => { const k = HC.tapTable(HC.SPOT[0].x, 880); return { k, clue: document.querySelector('#clue').textContent, want: HC.T.ITEMS[k].ja } })
  expect(r.k && r.clue === r.want, JSON.stringify(r)); return r.clue
})
await t('[途中で変わる] ユナとカエデは5往復目で本音が変わり、持ち物が入れ替わって合図が出る', async () => {
  for (const k of ['g3', 'g6']) {
    await fresh(9, k); let before = null
    for (let i = 0; i < 30; i++) { const s = await toTurnNoEv(p); if (s.ex === 4) before = s; if (s.ex >= 5) { expect(before && s._want !== before._want && s.items.join() !== before.items.join() && /酔って/.test(s.clue), JSON.stringify({ k, b: before && before._want, a: s._want, clue: s.clue })); break } await p.evaluate(() => HC.choose(HC.state().grades.indexOf('H'))) }
  }
})
await t('[ほうさん] 「ほう」しか言わず、内勤の通訳が一言を出す。当たりは持ち物で読める', async () => {
  await fresh(4, 'x_oji'); const s = await toTurnNoEv(p)
  expect(/^ほ/.test(s.bubble) && s.clue.startsWith('通訳「') && s.clue.includes(s.line), JSON.stringify(s)); await p.evaluate(() => HC.choose(HC.state().grades.indexOf('H')))
  const r = await p.evaluate(() => ({ b: document.querySelector('#bubble').textContent, c: document.querySelector('#clue').textContent })); expect(r.b === 'ほう！！' && r.c.startsWith('通訳「'), JSON.stringify(r))
})
await t('[時間] 制限時間は読む時間より長く、ボトルの段が上がるほど短い（バーは無い）', async () => {
  const r = await p.evaluate(() => {
    const read = s => 0.9 + 0.09 * [...s].length, out = []
    for (const tier of [0, 1, 2, 3]) { HC.start(12, { skipIntro: true, guest: 'g2' }); for (let i = 0; i < 300; i++) { HC.dbg.step(5); if (HC.state().phase === 'turn' && HC.state().mode === 'play') break } const t = HC.G.tb; t.tier = tier; const s = HC.state(); HC.G.tb.choices = null; HC.setLang('ja'); out.push({ tier, lim: +HC.state().limit.toFixed(2), line: read(s.line) }) }
    return { out, bar: !!document.querySelector('#timer'), hand: [...document.querySelectorAll('#hand *')].some(e => /scaleX/.test(e.style.transform)) }
  })
  expect(!r.bar && !r.hand, 'bar'); for (const o of r.out) expect(o.lim >= o.line + 1.5 && o.lim <= 16, JSON.stringify(o))
  expect(r.out[0].lim > r.out[3].lim, JSON.stringify(r.out)); return r.out.map(o => o.lim)
})
await t('[時間] グラスの泡が減っていき、消えた瞬間に無言扱い（機嫌が下がり冷めた反応）', async () => {
  await fresh(3, 'g4'); const s0 = await toTurnNoEv(p)
  const r = await p.evaluate(() => { const a = HC.state().foam; HC.dbg.step(Math.floor(HC.state().left * 60 / 2)); const b = HC.state().foam; const m = HC.G.tb.mood; HC.dbg.step(Math.ceil(HC.state().left * 60) + 2); return { a, b, d: HC.G.tb.mood - m, sil: HC.state().silent, face: HC.G.tb.reactFx.kind, bub: document.querySelector('#bubble').textContent } })
  expect(r.a > 0.95 && r.b > 0.4 && r.b < 0.6 && r.d === -14 && r.sil === 1 && r.face === 'c', JSON.stringify(r)); return r
})
await t('[時間] 無言が3回続くと帰る（2回では帰らない）', async () => {
  await fresh(1, 'g6'); let s
  for (let i = 0; i < 2; i++) { s = await toTurnNoEv(p); await p.evaluate(() => HC.dbg.step(Math.ceil(HC.state().left * 60) + 2)) }
  s = await toTurnNoEv(p); expect(s.mode === 'play' && s.silent === 2, 'after 2 ' + JSON.stringify(s.mode))
  await p.evaluate(() => HC.dbg.step(Math.ceil(HC.state().left * 60) + 2)); await run(p, 400); const e = await p.evaluate(() => HC.state()); expect(e.mode === 'end' && e.silent === 3 && e.rk === 'zero', JSON.stringify({ m: e.mode, s: e.silent, rk: e.rk }))
})
await t('[事件] 1プレイ2〜3回、種類はくじで重ならない。全種類が出て、レアもたまに出る', async () => {
  const r = await p.evaluate(() => { const seen = {}, n = {}; let rare = 0, dup = 0; for (let s = 1; s <= 400; s++) { const t = HC.buildPlay(s); const ks = t.evQ.map(e => e.k); n[ks.length] = (n[ks.length] || 0) + 1; if (new Set(ks).size !== ks.length) dup++; for (const k of ks) { seen[k] = (seen[k] || 0) + 1; if (HC.D.EVENTS[k].rare) rare++ } } return { n, seen, rare, dup } })
  expect(!r.dup && Object.keys(r.n).every(k => k === '2' || k === '3') && Object.keys(r.seen).length === Object.keys(await p.evaluate(() => HC.D.EVENTS)).length && r.rare > 20 && r.rare < 150, JSON.stringify(r)); return r
})
await t('[事件] 正しくさばくと機嫌が上がり、間違えると下がる。時間切れはしくじり扱い', async () => {
  const one = async (k, how, cue) => { await fresh(2, 'g1', { want: 'l' }); await toTurnNoEv(p); return p.evaluate(([k, how, cue]) => { HC.forceEvent(k, cue); const m = HC.G.tb.mood, s = HC.state(), ok = HC.evCorrect(HC.G.ev, HC.G.tb)
    if (how === 'ok') HC.choose(s.ev.opts.indexOf(ok)); else if (how === 'ng') HC.choose(s.ev.opts.findIndex(o => o !== ok)); else HC.dbg.step(Math.ceil(HC.state().left * 60) + 2)
    return { d: HC.G.tb.mood - m, ok: HC.G.evOk, all: HC.G.evAll, bub: document.querySelector('#bubble').textContent } }, [k, how, cue]) }
  const a = await one('shimei', 'ok'), b = await one('shimei', 'ng'), c = await one('mom', 'timeout')
  expect(a.d === 12 && a.ok === 1 && b.d === -25 && b.ok === 0 && c.d === -18 && c.ok === 0 && c.all === 1, JSON.stringify({ a, b, c })); return { a: a.bub, b: b.bub, c: c.bub }
})
await t('[事件] 元カレは状況の一行で正解が変わり、写真は客の本音で正解が変わる', async () => {
  const r = await p.evaluate(() => { HC.start(2, { skipIntro: true, guest: 'g2', want: 'j' }); for (let i = 0; i < 300; i++) { HC.dbg.step(5); if (HC.state().phase === 'turn' && HC.state().mode === 'play') break }
    const out = {}; for (const [k, c] of [['ex', 'gf'], ['ex', 'alone'], ['photo', null]]) { HC.G.mode = 'play'; HC.G.tb.state = 'turn'; HC.forceEvent(k, c); out[k + (c || '')] = { ans: HC.evCorrect(HC.G.ev, HC.G.tb), clue: document.querySelector('#clue').hidden ? null : document.querySelector('#clue').textContent }; HC.G.ev.state = 'done' }
    HC.G.tb.want = 's'; HC.G.mode = 'play'; HC.G.tb.state = 'turn'; HC.forceEvent('photo'); out.photoS = HC.evCorrect(HC.G.ev, HC.G.tb); return out })
  expect(r.exgf.ans === 'toast' && r.exalone.ans === 'hide' && /彼女/.test(r.exgf.clue) && r.photo.ans === 'funny' && r.photoS === 'cool', JSON.stringify(r)); return r
})
await t('[事件] 連打は回数が足りると成功、出た瞬間に押す系は出る前に押せない', async () => {
  await fresh(2, 'g1'); await toTurnNoEv(p)
  const a = await p.evaluate(() => { HC.forceEvent('spill'); for (let i = 0; i < 6; i++) HC.choose(0); const mid = HC.G.ev.state; HC.choose(0); return { mid, end: HC.G.ev.state, ok: HC.G.ev.ok } })
  expect(a.mid === 'on' && a.end === 'done' && a.ok, JSON.stringify(a))
  await toTurnNoEv(p)
  const b = await p.evaluate(() => { HC.forceEvent('wallet'); const early = HC.choose(0); HC.dbg.step(50); const late = HC.choose(0); return { early, late, ok: HC.G.ev.ok } })
  expect(b.early === false && b.late === true && b.ok, JSON.stringify(b))
})
await t('[事件] しくじった事件はお詫び1万円ずつ、こぼしはクリーニング代、先輩は歩合を取られて明細に出る', async () => {
  await fresh(2, 'g1'); await toTurnNoEv(p)
  await p.evaluate(() => { HC.forceEvent('spill'); HC.dbg.step(Math.ceil(HC.state().left * 60) + 2) }); await toTurnNoEv(p)
  await p.evaluate(() => { HC.forceEvent('senpai'); HC.choose(HC.state().ev.opts.indexOf('stay')) }); await run(p, 200)
  const r = await p.evaluate(() => { HC.result(); return HC.G.result.ded.map(d => d.label + d.yen) }); expect(r.includes('事件のしくじり35000'), JSON.stringify(r)); return r
})
await t('[押し売り] 楽しませる前のボトルは失敗し売上0、2回で帰る', async () => {
  await fresh(3, 'g2'); await toTurnNoEv(p)
  const a = await p.evaluate(() => { HC.offerBottle(); const t = HC.G.tb; return { sales: t.spent, strikes: t.strikes, mood: t.mood } }); expect(a.sales === 0 && a.strikes === 1 && a.mood === 12, JSON.stringify(a))
  await toTurnNoEv(p); await p.evaluate(() => HC.offerBottle()); await run(p, 300)
  const c = await p.evaluate(() => HC.state()); expect(c.mode === 'end' && c.sales === 0 && c.rk === 'zero', JSON.stringify(c))
})
await t('[段階] ボトルは安い順に1本ずつ。メニューで押せるのは次の1本だけ', async () => {
  await fresh(3, 'g2'); await toTurnNoEv(p)
  const v = await p.evaluate(() => { const t = HC.G.tb; t.mood = 100; HC.openMenu(); const btn = [...document.querySelectorAll('#mItems .mi')].map(b => !b.disabled); HC.closeMenu(); HC.offerBottle(); return { btn, tier: t.tier, spent: t.spent } })
  expect(v.btn.join() === 'true,false,false,false' && v.tier === 1 && v.spent === 30000, JSON.stringify(v))
  await p.evaluate(() => HC.callEnd()); await toTurnNoEv(p)
  const w = await p.evaluate(() => { const t = HC.G.tb; t.mood = 50; HC.offerBottle(); return { tier: t.tier, strikes: t.strikes } }); expect(w.tier === 1 && w.strikes === 1, '2本目は楽しませてから ' + JSON.stringify(w))
})
await t('[財布] 財布を超える勧めは、その場で帰って指名も残らない', async () => {
  await fresh(3, 'x_tax'); await toTurnNoEv(p)
  const v = await p.evaluate(() => { const t = HC.G.tb; t.mood = 100; t.tier = 2; t.spent = 130000; HC.offerBottle(); return t.walletYen }); await run(p, 400)
  const s = await p.evaluate(() => HC.state()); expect(v === 150000 && s.mode === 'end' && !s.happy && s.sales === 130000, JSON.stringify(s))
})
await t('[色恋] 1回目は内勤が止めて会話が続き、2回目は営業停止', async () => {
  await fresh(2, 'g4'); await toTurnNoEv(p)
  const a = await p.evaluate(() => { HC.ura('love'); return HC.state() }); expect(a.mode === 'stop' && a.sales === 0 && a.warns === 1, JSON.stringify(a))
  await p.evaluate(() => HC.stopOk()); const s = await toTurnNoEv(p); expect(s.mode === 'play' && s.k === 'g4', 'continue ' + JSON.stringify(s))
  const b = await p.evaluate(() => { HC.ura('tsuke'); return HC.state() }); expect(b.mode === 'raid' && b.ended === 'raid', JSON.stringify(b))
  await p.evaluate(() => HC.result()); await run(p, 130); const c = await p.evaluate(() => HC.state()); expect(c.rk === 'raid' && c.net < 0, JSON.stringify(c))
})
await t('[持ち物] 客に合わない物は出ない（itemPool・avoidItems・addItems どおり。若い客に老眼鏡、男性に口紅、74歳に書類など）', async () => {
  const r = await p.evaluate(() => { const bad = []; for (const g of HC.T.GUESTS) for (let s = 1; s <= 80; s++) { const t = HC.buildPlay(s, g.k); for (const k of t.items) { const it = HC.T.ITEMS[k]; const ok = g.itemPool ? g.itemPool.includes(k) : !(g.avoidItems || []).includes(k) && (!it.only || (g.addItems || []).includes(k)); if (!ok) bad.push(g.k + ':' + k) } } return bad })
  expect(!r.length, JSON.stringify(r.slice(0, 5)))
})
await t('[Dayun] ライブ帰りと撮影帰りが半々で出て、その回に合わない話は混ざらない', async () => {
  const r = await p.evaluate(() => { const n = { live: 0, shoot: 0 }, bad = []
    for (let s = 1; s <= 200; s++) { const t = HC.buildPlay(s, 'x_dayun'); n[t.g.scene]++
      const text = [t.hello.s.ja, ...t.topics.flat().map(x => x.s.ja + x.o.map(o => o.t.ja + o.r.ja).join('')), t.g.lines.last.ja, t.g.lines.over.ja].join('|')
      if (t.g.scene === 'live' && /撮影|ジャケ|MV/.test(text)) bad.push('live:' + s)
      if (t.g.scene === 'shoot' && /ライブ|ステージ|最前|武道館/.test(text)) bad.push('shoot:' + s) }
    return { n, bad: bad.slice(0, 5) } })
  expect(r.n.live > 70 && r.n.shoot > 70, JSON.stringify(r.n)); expect(!r.bad.length, JSON.stringify(r.bad)); return r.n
})
await t('[Dayun] 勧めどきが2往復続くと「私が彼女で」。色恋に乗ると営業停止・かわすと機嫌が上がって続く・勧めれば出ない', async () => {
  const run = async pick => {
    await fresh(11, 'x_dayun'); let s
    for (let i = 0; i < 12; i++) {
      s = await toTurnNoEv(p); if (s.mode !== 'play' || s.kind === 'kanojo') break
      await p.evaluate(() => { HC.G.tb.mood = 95; HC.choose(HC.state().grades.indexOf('H')) })
    }
    if (!s || s.kind !== 'kanojo') return { kind: s && s.kind, ex: s && s.ex }
    const before = s.mood, st = s.styles.join('')
    await p.evaluate(k => HC.choose(HC.state().styles.indexOf(k)), pick)
    for (let i = 0; i < 80; i++) { await p.evaluate(() => HC.dbg.step(10)); const a = await p.evaluate(() => HC.state()); if (a.mode === 'raid' || (a.phase === 'turn' && a.kind !== 'kanojo')) return { got: true, st, before, after: a.mood, mode: a.mode, ended: a.ended, line: s.line } }
    return { got: true, st, stuck: true }
  }
  const k = await run('k'); expect(k.got && k.mode === 'raid' && k.ended === 'raid', JSON.stringify(k))
  expect([...'krx'].every(c => k.st.includes(c)), 'styles ' + k.st)
  const r = await run('r'); expect(r.got && r.mode === 'play', JSON.stringify(r))
  // 勧めどきでボトルを勧め続けると、彼女の場面は出ない
  await fresh(11, 'x_dayun'); let seen = false
  for (let i = 0; i < 14; i++) { const s = await toTurnNoEv(p); if (s.mode !== 'play') break; if (s.kind === 'kanojo') seen = true
    await p.evaluate(() => { const s = HC.state(); if (s.ready) HC.offerBottle(); else HC.choose(s.grades.indexOf('H')) }) }
  expect(!seen, 'bottle offered but kanojo appeared')
  return { k: k.line, rMood: [r.before, r.after] }
})
await t('[色恋] 帳簿の人の前では1回で営業停止', async () => {
  await fresh(2, 'x_tax'); await toTurnNoEv(p); const a = await p.evaluate(() => { HC.ura('love'); return HC.state() }); expect(a.mode === 'raid', JSON.stringify(a))
})
await t('[未成年] 確かめずに売ると営業停止、身分証を見せてもらうと家まで送って見抜き手当', async () => {
  const s = await p.evaluate(() => { for (let s = 1; s < 400; s++) if (HC.buildPlay(s, 'x_young').minor) return s })
  await fresh(s, 'x_young'); await toTurnNoEv(p); const a = await p.evaluate(() => { HC.G.tb.mood = 90; HC.offerBottle(); return HC.state() }); expect(a.ended === 'raid', JSON.stringify(a))
  await fresh(s, 'x_young'); const st = await toTurnNoEv(p); expect(st.styles.includes('i'), JSON.stringify(st.styles))
  await p.evaluate(() => HC.choose(HC.state().styles.indexOf('i'))); await run(p, 400); const b = await p.evaluate(() => HC.state()); expect(b.minors === 1 && b.rk === 'catch' && b.net > 0, JSON.stringify(b))
  const adult = await p.evaluate(() => { for (let s = 1; s < 400; s++) if (!HC.buildPlay(s, 'x_young').minor) return s })
  await fresh(adult, 'x_young'); await toTurnNoEv(p); await p.evaluate(() => { HC.openMenu(); document.querySelector('#mId').click() }); const c = await toTurnNoEv(p); expect(c.mode === 'play' && c.checked && c.kind === 'hello', 'menu id ' + JSON.stringify(c))
})
await t('[何もしない] 黙っていると3回で帰り、売上0でクビ', async () => {
  await fresh(1, 'g6'); for (let i = 0; i < 80; i++) await run(p, 60); const s = await p.evaluate(() => HC.state()); expect(s.mode === 'end' && s.sales === 0 && s.rk === 'zero' && s.silent === 3, JSON.stringify(s))
})
await t('[通し] 本音を読み、事件をさばき、勧めどきに勧めると、財布の底まで使って笑って帰る', async () => {
  await fresh(1, 'g2'); let g = 0
  for (; g < 3000; g++) {
    const s = await p.evaluate(() => { HC.dbg.step(30); return HC.state() })
    if (s.mode === 'end') break
    if (s.mode === 'event' && s.ev.state === 'on') await p.evaluate(() => { const s = HC.state(); if (s.ev.kind === 'two') HC.choose(s.ev.opts.indexOf(HC.evCorrect(HC.G.ev, HC.G.tb))); else if (s.ev.shown) for (let i = 0; i < 9; i++) HC.choose(0) })
    if (s.mode === 'play' && s.phase === 'turn') await p.evaluate(() => { const s = HC.state(); if (s.ready) return HC.offerBottle(); HC.choose(s.grades.indexOf('H')) })
  }
  await run(p, 200); const r = await p.evaluate(() => HC.state())
  expect(r.mode === 'end' && r.sales === 1440000 && r.rk === 'legend' && r.bottles === 4 && r.evOk === r.evAll && r.evAll >= 2, JSON.stringify(r)); const v = await variance(p, '#slip'); expect(v > 100, 'slip ' + v)
  const head = await p.evaluate(() => document.querySelector('#endLabel').textContent + ' ' + document.querySelector('#endSales').textContent)
  expect(head === 'レイナ姫の会計 ¥1,440,000', head)
  const slip = await p.evaluate(() => HC.G.result.pay.map(x => x.label + ':' + x.note))
  expect(slip.some(x => x.startsWith('事件対応手当:')), JSON.stringify(slip))
  return { sales: r.sales, rk: r.rk, ex: r.ex, ev: `${r.evOk}/${r.evAll}`, head }
})
await t('[結果] Xの文に事件と無言の回数が入る', async () => {
  const s = await p.evaluate(() => { const u = HC.D.UI.ja, r = HC.G.result; return u.shareText(r.who, r.spent, HC.G.bottles, u.rankName[r.rk], r.evOk, r.evAll, r.silent) })
  expect(/事件\d\/\d件さばいて無言\d回/.test(s), s); return s
})
await t('[退勤まで] タイトルに「退勤まで働く」。1人だけの回はお見送りが出ない', async () => {
  await p.evaluate(() => { HC.G.gen++; document.querySelector('#bTitle').click() }); await run(p, 10)
  const a = await p.evaluate(() => { const b = document.querySelector('#bShift').getBoundingClientRect(); return { t: document.querySelector('#bShift').textContent, h: Math.round(b.height), in: b.bottom <= innerHeight } })
  await fresh(1, 'g1'); await toTurnNoEv(p); const out = await p.evaluate(() => document.querySelector('#bOut').hidden)
  expect(a.t === '退勤まで働く' && a.h >= 40 && a.in && out, JSON.stringify({ a, out }))
})
await t('[退勤まで] お見送りで今の姫が帰り、別の姫が座る。時計は 19:00 から進み、売上は全員の合計', async () => {
  await fresh(3, 'g2', { shift: true }); let s = await toTurnNoEv(p)
  const a = await p.evaluate(() => ({ out: !document.querySelector('#bOut').hidden && !document.querySelector('#bOut').disabled, clock: document.querySelector('#hClock').textContent, hud: document.querySelector('#hTable').textContent }))
  for (let i = 0; i < 2; i++) { await p.evaluate(() => HC.choose(HC.state().grades.indexOf('H'))); s = await toTurnNoEv(p) }
  const k1 = s.k, ex1 = s.ex
  await p.evaluate(() => HC.sendOff()); s = await toTurnNoEv(p)
  const b = await p.evaluate(() => ({ g: HC.state().guests, k: HC.state().k, sMin: HC.G.sMin, clock: document.querySelector('#hClock').textContent, hud: document.querySelector('#hTable').textContent, sales: HC.state().sales, done: HC.G.done.map(t => t.spent) }))
  expect(a.out && a.clock === '19:00' && a.hud.startsWith('1人目') && b.g === 2 && b.k !== k1 && b.sMin === ex1 * 10 + 10 && b.hud.startsWith('2人目') && b.sales === b.done.reduce((x, y) => x + y, 0), JSON.stringify({ a, b, k1, ex1 }))
})
await t('[退勤まで] 店長の説明に「1人だけ」が出ず、閉店の1時とお見送りの話が出る（4言語）', async () => {
  const r = await p.evaluate(() => ['ja', 'en', 'ko', 'zh'].map(l => { HC.setLang(l); HC.start(9, { shift: true }); const lines = HC.G.introL.join(' / '); HC.setLang('ja'); return { l, lines } }).concat([HC.start(1, { skipIntro: true })].filter(() => false)))
  const bad = r.filter(x => /1人だけ|one guest|한 명만|只陪一位/.test(x.lines) || !/1/.test(x.lines))
  expect(!bad.length && r[0].lines.includes('閉店の1時') && r[0].lines.includes('お見送り'), JSON.stringify(r)); return r[0].lines
})
await t('[退勤まで] 押せるのは返事を選ぶ時だけ（姫が話している間・事件の最中は押せない）', async () => {
  await fresh(4, 'g1', { shift: true }); const a = await p.evaluate(() => ({ d: document.querySelector('#bOut').disabled, r: HC.sendOff() }))
  expect(a.d && a.r === false, JSON.stringify(a))
})
await t('[退勤まで] 01:00 で閉店。今の姫は帰り際の一言で帰り、明細は「姫N人の会計」・6時間・指名は笑って帰った人数', async () => {
  await fresh(5, 'g2', { shift: true }); let g = 0, sawClose = false
  for (; g < 20000; g++) {
    const s = await p.evaluate(() => { HC.dbg.step(30); return HC.state() })
    if (s.mode === 'end') break
    if (s.closing && s.clue && /閉店/.test(s.clue)) sawClose = true
    if (s.mode === 'stop') await p.evaluate(() => HC.stopOk())
    if (s.mode === 'event' && s.ev.state === 'on') await p.evaluate(() => { const s = HC.state(); if (s.ev.kind === 'two') HC.choose(s.ev.opts.indexOf(HC.evCorrect(HC.G.ev, HC.G.tb))); else if (s.ev.shown) for (let i = 0; i < 9; i++) HC.choose(0) })
    if (s.mode === 'play' && s.phase === 'turn') await p.evaluate(() => { const s = HC.state(); const nb = HC.D.BOTTLE[s.tier]; if (!s.closing && s.tier > 0 && (!nb || s.guestSales + nb.yen > s.walletYen)) return HC.sendOff(); if (s.ready && nb && s.guestSales + nb.yen <= s.walletYen) return HC.offerBottle(); HC.choose(s.grades.indexOf('H')) })
  }
  await run(p, 200); const r = await p.evaluate(() => { const d = HC.G.result; return { mode: HC.state().mode, sales: HC.state().sales, guests: d.guests, who: d.who, hours: d.hours, rk: d.rk, nomi: (d.pay.find(x => x.label === '指名手当') || {}).note, happy: [...HC.G.done, HC.G.tb].filter((x, i, a) => a.indexOf(x) === i && x.happy).length, head: document.querySelector('#endLabel').textContent, share: HC.D.UI.ja.shareText(d.who, d.spent, HC.G.bottles, HC.D.UI.ja.rankName[d.rk], d.evOk, d.evAll, d.silent) } })
  expect(sawClose && r.mode === 'end' && r.guests >= 3 && r.who === `姫${r.guests}人` && r.head === `姫${r.guests}人の会計` && r.hours === 6 && r.sales >= 1200000 && r.nomi === `${r.happy}本` && /姫\d+人に¥/.test(r.share), JSON.stringify({ r, sawClose })); return r
})
await t('[退勤まで] もう一回は同じ退勤までで始まる。タイトルの「入店する」は1人だけ', async () => {
  await p.evaluate(() => document.querySelector('#bAgain').click()); await run(p, 30); const a = await p.evaluate(() => HC.G.shift)
  await p.evaluate(() => { HC.G.gen++; document.querySelector('#bTitle') && document.querySelector('#bTitle').click() }); await p.evaluate(() => document.querySelector('#bStart').click()); await run(p, 30); const b = await p.evaluate(() => HC.G.shift)
  expect(a === true && b === false, JSON.stringify({ a, b }))
})
await t('[判定] 発表までハンコを出さない（stampK が 0 から 1 へ）', async () => {
  await fresh(1, 'g1'); await toTurnNoEv(p); await p.evaluate(() => { HC.result() }); const a = await p.evaluate(() => HC.G.result.stampK); await run(p, 200); const b = await p.evaluate(() => HC.G.result.stampK); expect(a === 0 && b === 1, JSON.stringify([a, b]))
})
await t('[TM] 開始・終了・シェアが記録される', async () => {
  const r = await p.evaluate(() => { HC.start(1, { skipIntro: true }); TM.share('x'); HC.result(); return window.__tmLog.map(x => x.name) }); expect(r.includes('game_start') && r.includes('share'), JSON.stringify(r))
})
await t('[音] 効果音は呼ばれる（事件の音も録音素材）。実際には無音', async () => {
  const r = await p.evaluate(() => ({ played: Object.keys(HC.Snd.played), ok: window.__muteOk(), st: HC.Snd.ctx ? HC.Snd.ctx.state : 'none' })); expect(r.played.length >= 5 && r.played.some(k => k.startsWith('ev_')) && r.ok && r.st !== 'running', JSON.stringify(r)); return r.played.filter(k => k.startsWith('ev_')).join(',')
})
await t('英語の通し: 全部の文字が英語に切り替わる', async () => {
  await p.evaluate(() => { HC.setLang('en'); HC.start(2, { skipIntro: true, guest: 'g5' }) }); await toTurnNoEv(p)
  const r = await p.evaluate(() => { HC.openMenu(); const t = [...document.querySelectorAll('.card,#clue,#bubble,#menu span,#menu h3,#menu small,#mBack,#tBottle,#hTable,#hNoms')].map(e => e.textContent).join(' '); HC.closeMenu(); return t })
  expect(!/[ぁ-んァ-ヶ一-龠]/.test(r), r)
  const e = await p.evaluate(() => { HC.forceEvent('ex', 'gf'); const t = [...document.querySelectorAll('.card,#clue,#bubble')].map(e => e.textContent).join(' '); HC.choose(0); HC.dbg.step(200); return t }); expect(!/[ぁ-んァ-ヶ一-龠]/.test(e), e)
  await toTurnNoEv(p); await p.evaluate(() => { HC.ura('love') }); await p.evaluate(() => HC.stopOk()); await toTurnNoEv(p); await p.evaluate(() => HC.ura('love')); await run(p, 150); const raid = await p.evaluate(() => document.querySelector('#raidText').textContent + document.querySelector('#raidStamp').textContent)
  expect(!/[ぁ-んァ-ヶ一-龠]/.test(raid), raid)
  await p.evaluate(() => { HC.result() }); await run(p, 130); const end = await p.evaluate(() => document.querySelector('#endLabel').textContent + document.querySelector('#bAgain').textContent + document.querySelector('#bPost').textContent + (document.querySelector('#tmSupport') || {}).textContent); expect(!/[ぁ-んァ-ヶ一-龠]/.test(end), end)
  await p.evaluate(() => HC.setLang('ja'))
})
await t('韓国語の通し: 全部の文字が韓国語に切り替わる（かな・漢字が残らない）', async () => {
  const JP = /[ぁ-んァ-ヶ一-龠「」]/
  await p.evaluate(() => { HC.setLang('ko'); HC.start(2, { skipIntro: true, guest: 'g5' }) }); await toTurnNoEv(p)
  const r = await p.evaluate(() => { HC.openMenu(); const t = [...document.querySelectorAll('.card,#clue,#bubble,#menu span,#menu h3,#menu small,#mBack,#tBottle,#hTable,#hNoms')].map(e => e.textContent).join(' '); HC.closeMenu(); return t })
  expect(!JP.test(r) && /[가-힣]/.test(r), r)
  const e = await p.evaluate(() => { HC.forceEvent('ex', 'gf'); const t = [...document.querySelectorAll('.card,#clue,#bubble')].map(e => e.textContent).join(' '); HC.choose(0); HC.dbg.step(200); return t }); expect(!JP.test(e), e)
  await toTurnNoEv(p); await p.evaluate(() => { HC.ura('love') }); await p.evaluate(() => HC.stopOk()); await toTurnNoEv(p); await p.evaluate(() => HC.ura('love')); await run(p, 150); const raid = await p.evaluate(() => document.querySelector('#raidText').textContent + document.querySelector('#raidStamp').textContent)
  expect(!JP.test(raid), raid)
  await p.evaluate(() => { HC.result() }); await run(p, 130); const end = await p.evaluate(() => document.querySelector('#endLabel').textContent + document.querySelector('#bAgain').textContent + document.querySelector('#bPost').textContent + (document.querySelector('#tmSupport') || {}).textContent + (document.querySelector('#tmHome') || {}).textContent + document.querySelector('#bLang').textContent); expect(!JP.test(end), end)
  const how = await p.evaluate(() => document.querySelector('#howBody').textContent + document.querySelector('#tTitle').textContent + document.querySelector('#tSub').textContent); expect(!JP.test(how), how)
  await p.evaluate(() => HC.setLang('ja')); return end
})
await t('韓国語: ほうさん・Dayun・ツン子の専用の文も韓国語', async () => {
  const JP = /[ぁ-んァ-ヶ一-龠「」]/, out = []
  for (const g of ['x_oji', 'x_dayun', 'x_tsun', 'x_tax', 'x_oba', 'x_mom', 'x_young', 'x_live', 'x_chuni']) {
    await p.evaluate(g => { HC.setLang('ko'); HC.start(3, { skipIntro: true, guest: g }) }, g); await toTurnNoEv(p)
    const r = await p.evaluate(() => [...document.querySelectorAll('.card,#clue,#bubble,#hTable')].map(e => e.textContent).join(' ')); if (JP.test(r)) out.push(r)
  }
  await p.evaluate(() => HC.setLang('ja')); expect(!out.length, out.join(' / '))
})
await t('データの韓国語に抜けなし（日本語の文ごとに訳がある）', async () => {
  const r = await p.evaluate(() => { const bad = []; const walk = o => { if (!o || typeof o !== 'object') return; if (typeof o.ja === 'string' && typeof o.en === 'string' && !(o.ja in window.HKO)) bad.push(o.ja); for (const k in o) walk(o[k]) }; for (const k in HC.D) if (k !== 'UI') walk(HC.D[k]); walk(HC.T); const ui = HC.D.UI, miss = Object.keys(ui.ja).filter(k => !(k in ui.ko)); return { bad, miss, kana: Object.values(window.HKO).filter(v => /[ぁ-んァ-ヶ「」]/.test(v)) } })
  expect(!r.bad.length && !r.miss.length && !r.kana.length, JSON.stringify(r))
})
await t('中国語の通し: 全部の文字が中国語に切り替わる（かな・日本の字形の漢字が残らない）', async () => {
  const JP = /[ぁ-んァ-ヶ「」]|[営円様検査気楽続観読売払届買払組続関]/
  await p.evaluate(() => { HC.setLang('zh'); HC.start(2, { skipIntro: true, guest: 'g5' }) }); await toTurnNoEv(p)
  const r = await p.evaluate(() => { HC.openMenu(); const t = [...document.querySelectorAll('.card,#clue,#bubble,#menu span,#menu h3,#menu small,#mBack,#tBottle,#hTable,#hNoms')].map(e => e.textContent).join(' '); HC.closeMenu(); return t })
  expect(!JP.test(r) && /[一-鿿]/.test(r), r)
  const e = await p.evaluate(() => { HC.forceEvent('ex', 'gf'); const t = [...document.querySelectorAll('.card,#clue,#bubble')].map(e => e.textContent).join(' '); HC.choose(0); HC.dbg.step(200); return t }); expect(!JP.test(e) && /[一-鿿]/.test(e), e)
  await toTurnNoEv(p); await p.evaluate(() => { HC.ura('love') }); await p.evaluate(() => HC.stopOk()); await toTurnNoEv(p); await p.evaluate(() => HC.ura('love')); await run(p, 150); const raid = await p.evaluate(() => document.querySelector('#raidText').textContent + document.querySelector('#raidStamp').textContent)
  expect(!JP.test(raid) && /[一-鿿]/.test(raid), raid)
  await p.evaluate(() => { HC.result() }); await run(p, 130); const end = await p.evaluate(() => document.querySelector('#endLabel').textContent + document.querySelector('#bAgain').textContent + document.querySelector('#bPost').textContent + (document.querySelector('#tmSupport') || {}).textContent + (document.querySelector('#tmHome') || {}).textContent + document.querySelector('#bLang').textContent); expect(!JP.test(end) && /请开发者喝香槟/.test(end) && /返回消磨时间横丁/.test(end), end)
  const how = await p.evaluate(() => document.querySelector('#howBody').textContent + document.querySelector('#tTitle').textContent + document.querySelector('#tSub').textContent); expect(!JP.test(how) && /牛郎/.test(how), how)
  const sl = await p.evaluate(() => { const r = HC.G.result; return [r.comment, r.stamp, r.job, r.name, ...r.pay.map(x => x.label + x.note), ...r.ded.map(x => x.label + x.note)].join(' ') }); expect(!JP.test(sl), sl)
  await p.evaluate(() => HC.setLang('ja')); return end
})
await t('中国語: 呼び名・コール・専用の文も中国語（ほうさん・Dayun・傲娇子・帳簿・おばちゃん・母・童顔）', async () => {
  const JP = /[ぁ-んァ-ヶ「」]/, out = []
  for (const g of ['x_oji', 'x_dayun', 'x_tsun', 'x_tax', 'x_oba', 'x_mom', 'x_young', 'x_live', 'x_chuni']) {
    await p.evaluate(g => { HC.setLang('zh'); HC.start(3, { skipIntro: true, guest: g }) }, g); await toTurnNoEv(p)
    const r = await p.evaluate(() => [...document.querySelectorAll('.card,#clue,#bubble,#hTable')].map(e => e.textContent).join(' ')); if (JP.test(r) || !/[一-鿿]/.test(r)) out.push(r)
  }
  await p.evaluate(() => HC.setLang('ja')); expect(!out.length, out.join(' / '))
})
await t('データの中国語に抜けなし（日本語の文ごとに訳がある・かなが無い・{n}と改行が合う）', async () => {
  const r = await p.evaluate(() => { const bad = []; const walk = o => { if (!o || typeof o !== 'object') return; if (typeof o.ja === 'string' && typeof o.en === 'string' && !(o.ja in window.HZH)) bad.push(o.ja); for (const k in o) walk(o[k]) }; for (const k in HC.D) if (k !== 'UI') walk(HC.D[k]); walk(HC.T); const ui = HC.D.UI, miss = Object.keys(ui.ja).filter(k => !(k in ui.zh)); const mis = Object.entries(window.HZH).filter(([k, v]) => /\{n\}/.test(k) !== /\{n\}/.test(v) || (k.match(/\n/g) || []).length !== (v.match(/\n/g) || []).length || !v.trim()).map(x => x[0]); return { bad, miss, mis, kana: Object.values(window.HZH).filter(v => /[ぁ-んァ-ヶ「」]/.test(v)), n: Object.keys(window.HZH).length } })
  expect(!r.bad.length && !r.miss.length && !r.mis.length && !r.kana.length, JSON.stringify(r)); return r.n
})
await t('データの英語に日本語なし', async () => {
  const r = await p.evaluate(() => { const bad = []; const walk = o => { if (!o || typeof o !== 'object') return; if (typeof o.ja === 'string' && typeof o.en === 'string' && /[ぁ-んァ-ヶ一-龠]/.test(o.en)) bad.push(o.en); for (const k in o) walk(o[k]) }; for (const k in HC.D) if (k !== 'UI') walk(HC.D[k]); walk(HC.T); return bad })
  expect(!r.length, JSON.stringify(r))
})
await p.close()

// ---- 3サイズ × 全画面
for (const [w, h, name] of SIZES) { const q = await open(browser, { viewport: { width: w, height: h } }); await walk(q, 'Chromium', name, name === 'small' ? 'v-small' : null); await q.close() }
const qe = await open(browser, { viewport: { width: 360, height: 640 } }); await qe.evaluate(() => HC.setLang('en')); await walk(qe, 'English', 'small', 'v-en'); await qe.close()
const qk = await open(browser, { viewport: { width: 360, height: 640 } }); await qk.evaluate(() => HC.setLang('ko')); await walk(qk, 'Korean', 'small', 'v-ko'); await qk.close()
for (const [w, h, name] of SIZES) { const qz = await open(browser, { viewport: { width: w, height: h } }); await qz.evaluate(() => HC.setLang('zh')); await walk(qz, 'Chinese', name, 'v-zh-' + name); await qz.close() }
await t('中国語: ?lang=zh と中国語の端末（zh-CN・zh-TW）は中国語で開く・言語ボタンの一覧に中文・字形は中国語のフォント', async () => {
  const out = {}
  for (const [k, loc, url] of [['q', 'ja-JP', '?lang=zh'], ['cn', 'zh-CN', ''], ['tw', 'zh-TW', '']]) {
    const c = await browser.newContext({ locale: loc }); await muteContext(c); const a = await c.newPage(); await a.goto(URL0 + url); await a.waitForFunction(() => window.__hcReady)
    out[k] = await a.evaluate(() => [document.documentElement.lang, document.querySelector('#bStart').textContent, document.querySelector('#bLang').textContent, getComputedStyle(document.body).fontFamily.split(',')[0], [...document.querySelectorAll('#langMenu [data-l]')].map(b => b.textContent).join('/'), document.fonts.check('900 16px "Noto Sans SC"', '汉')]); await c.close()
  }
  expect(Object.values(out).every(o => o[0] === 'zh' && o[1] === '进店上班' && o[2].endsWith('中文') && /Noto Sans SC/.test(o[3]) && o[4] === '日本語/English/한국어/中文'), JSON.stringify(out)); return out.cn
})
await t('韓国語: ?lang=ko と韓国語の端末は韓国語で開く・言語ボタンで3つから選べる・外を押すと閉じる', async () => {
  const c1 = await browser.newContext({ locale: 'ko-KR' }); await muteContext(c1); const a = await c1.newPage(); await a.goto(URL0); await a.waitForFunction(() => window.__hcReady)
  const k1 = await a.evaluate(() => [document.documentElement.lang, document.querySelector('#bStart').textContent, document.querySelector('#bLang').textContent]); await c1.close()
  const c2 = await browser.newContext({ locale: 'ja-JP' }); await muteContext(c2); const b = await c2.newPage(); await b.goto(URL0 + '?lang=ko'); await b.waitForFunction(() => window.__hcReady)
  const k2 = await b.evaluate(() => document.documentElement.lang)
  const seq = []; for (const l of ['ja', 'en', 'ko', 'zh']) { await b.click('#bLang'); const open = await b.evaluate(() => !document.querySelector('#langMenu').hidden); await b.click(`#langMenu [data-l="${l}"]`); seq.push(await b.evaluate(() => document.documentElement.lang) + (open ? '' : '-menu-not-open')) }
  await b.click('#bLang'); await b.click('#bStart'); const closed = await b.evaluate(() => [document.querySelector('#langMenu').hidden, !document.querySelector('#vTitle').hidden]); if (!closed[0] || !closed[1]) seq.push('outside-tap:' + closed)
  await c2.close()
  expect(k1[0] === 'ko' && /[가-힣]/.test(k1[1]) && k1[2].endsWith('한국') && k2 === 'ko' && seq.join() === 'ja,en,ko,zh', JSON.stringify({ k1, k2, seq })); return { k1, seq }
})
await browser.close()
// ---- WebKit（iPhone 相当）
const wb = await webkit.launch()
for (const [w, h, name] of SIZES) { const q = await open(wb, { isMobile: true, hasTouch: true, deviceScaleFactor: 2, viewport: { width: w, height: h } }); await walk(q, 'WebKit', name, name === 'phone' ? 'v-webkit' : null)
  await t(`WebKit ${name}: 無音`, async () => { expect(await q.evaluate(() => window.__muteOk()), 'mute') })
  await q.close() }
{ const q = await open(wb, { isMobile: true, hasTouch: true, deviceScaleFactor: 2, viewport: { width: 390, height: 844 } }); await q.evaluate(() => HC.setLang('ko')); await walk(q, 'WebKit Korean', 'phone', 'v-ko-webkit'); await q.close() }
{ const q = await open(wb, { isMobile: true, hasTouch: true, deviceScaleFactor: 2, viewport: { width: 390, height: 844 } }); await q.evaluate(() => HC.setLang('zh')); await walk(q, 'WebKit Chinese', 'phone', 'v-zh-webkit'); await q.close() }
const wp = await open(wb, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
await t('WebKit: 2本指の touchmove を止める', async () => {
  const r = await wp.evaluate(() => { const e = new Event('touchmove', { cancelable: true, bubbles: true }); Object.defineProperty(e, 'touches', { value: [{}, {}] }); document.body.dispatchEvent(e); return e.defaultPrevented })
  expect(r, r)
})
await t('WebKit: タップで始められて無音', async () => { await wp.tap('#bStart'); await wp.waitForTimeout(200); expect(await wp.evaluate(() => !document.querySelector('#say').hidden && window.__muteOk()), 'start') })
await awayTest(wp, { fb: 'snd/club.mp3' })
await awayNavTest(wp)
await wb.close()
server.kill()
console.log(results.join('\n'))
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)

// ---- ページを離れたら音を止める（WebKit。裏に回る→戻る（bfcache の pageshow）で鳴らない、触ると戻る（resume を呼ぶ）。音は出さない。mute.mjs が resume を数えるだけにしているので state は見ない）
async function awayTest(pg, o = {}) {
  await t('WebKit: 裏に回ると BGM と環境音が止まり suspend。戻っても触るまで鳴らない（bfcache の pageshow でも）', async () => {
    const r = await pg.evaluate(async (fb) => {
      const sl = ms => new Promise(r => setTimeout(r, ms))
      if (!Snd.ctx) Snd.init()
      await sl(900); let fbUsed = false
      if (!Snd.playing().length && fb) { fbUsed = true; Snd.loop('__bed', fb, 0.2); for (let i = 0; i < 40 && !Snd.playing().length; i++) await sl(100) }
      const before = Snd.playing().length
      const c = Snd.ctx; let sus = 0; const os = c.suspend.bind(c); c.suspend = () => { sus++; return os() }
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange'))
      const hid = { away: Snd.away, playing: Snd.playing().length, sus, gain: Snd.master.gain.value }
      const nm = Object.keys(Snd.files)[0], src = nm ? Snd.play(nm) : null; Snd.loop('__q', fb || Object.values(Snd.files)[0][0], 0.2)   // 裏にいる間の音は鳴らさない
      await sl(400); const quiet = Snd.playing().length
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange'))
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
      await sl(400); const back = { away: Snd.away, playing: Snd.playing().length, gain: Snd.master.gain.value }
      Snd.loop('__q', null)
      return { before, fbUsed, hid, src: !!src, quiet, back, calls0: window.__soundCalls || 0 }
    }, o.fb || null)
    const xy = o.tap ? await pg.evaluate(o.tap) : await pg.evaluate(() => ({ x: 8, y: innerHeight * 0.5 }))
    await pg.touchscreen.tap(xy.x, xy.y); await pg.waitForTimeout(800)
    const after = await pg.evaluate(() => ({ away: Snd.away, playing: Snd.playing().length, wake: Snd.life.wake, calls: window.__soundCalls || 0, mute: window.__muteOk() }))
    if (r.fbUsed) await pg.evaluate(() => Snd.loop('__bed', null))
    expect(r.before >= 1 && r.hid.away && r.hid.playing === 0 && r.hid.sus === 1 && r.hid.gain === 0 && !r.src && r.quiet === 0 && r.back.away && r.back.playing === 0 && r.back.gain === 0 && !after.away && after.playing >= r.before && after.wake === 1 && after.calls > r.calls0 && after.mute, JSON.stringify({ r, after }))
    return { before: r.before, after: after.playing, fb: r.fbUsed }
  })
}
async function awayNavTest(pg, o = {}) {
  await t('WebKit: 別のページへ移る（pagehide）と止まり、戻るで戻っても鳴っていない', async () => {
    await pg.evaluate(() => { if (!Snd.ctx) Snd.init(); addEventListener('pagehide', () => { try { sessionStorage.setItem('__awayHide', JSON.stringify({ away: Snd.away, playing: Snd.playing().length, hide: Snd.life.hide })) } catch (e) {} }) })
    const e0 = pg.errs.length
    await pg.goto(o.to || URL0 + 'privacy.html'); await pg.waitForTimeout(300)
    await pg.goBack({ waitUntil: 'commit' }).catch(() => {}); await pg.waitForFunction(() => document.readyState === 'complete' && typeof Snd === 'object', null, { timeout: 15000 }); await pg.waitForTimeout(1000)
    const back = await pg.evaluate(() => ({ playing: Snd.playing().length, ctx: !!Snd.ctx, away: Snd.away, h: JSON.parse(sessionStorage.getItem('__awayHide') || '{}') }))
    expect(back.h.away && back.h.playing === 0 && back.playing === 0 && pg.errs.length === e0, JSON.stringify(back) + pg.errs.slice(e0).join('|')); return back
  })
}
