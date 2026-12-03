import '../mute-auto.mjs'   // ブラウザでは絶対に音を出さない。音は記録して ffmpeg で後から重ねる
// 退勤まで働くモードの紹介動画（2026-12-04 本人「動画撮って。音入れて。日本語で。編集もいい感じに。縦長はやめて。可能なら横長」）
// 1) ゲームを縦で撮る（1080x1920）→ 2) promo/shift-compose.mjs で 1920x1080 の横長に組む（真ん中にゲーム・左に題名・右に字幕）
// 流れ: タイトルで「退勤まで働く」→ 店長の説明 → 1人目（レイナ）にタワー → お見送り → 配信中のリカ → ルシフェリア → 1時に閉店 → 明細
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { serve, open, Recorder, mix, encode, inspect } from '../../_shared/promo-film.mjs'

const ROOT = new URL('..', import.meta.url).pathname
const SLUG = 'job-host'
const TMP = process.env.FRAMES || join(tmpdir(), `${SLUG}-shift-frames-${Date.now()}`)
const OUT_DIR = join(homedir(), 'Desktop/バカゲー動画'); mkdirSync(OUT_DIR, { recursive: true })
// 2人目からの客を決める（撮影用の写しだけ。ゲームのファイルは変えない）
const srv = await serve(ROOT, { 'game.js': [['do { t = buildPlay((G.seed + (G.done.length * 7919) + i * 104729) >>> 0) }', 'do { t = buildPlay((G.seed + (G.done.length * 7919) + i * 104729) >>> 0, (window.__ng || [])[G.done.length - 1]) }']] })
const { b, p, errs } = await open({ chromium, port: srv.port, path: '/?guest=g2', ready: '__hcReady', gpu: false })
await p.evaluate(() => {
  for (const k of ['jh_played', 'jh_tut_i', 'jh_tut']) localStorage.setItem(k, '1')
  window.__ng = ['x_live', 'x_chuni', 'g5', 'g4', 'g1', 'g3', 'x_oba']
  const F = window.__film
  F.hookSnd(); F.on()
  const st = document.createElement('style'); st.textContent = '.__tap{position:fixed;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.55);border:3px solid rgba(20,20,20,.55);pointer-events:none;z-index:99999;animation:__tp .38s ease-out forwards}@keyframes __tp{from{transform:scale(.5);opacity:1}to{transform:scale(1.25);opacity:0}}'
  document.head.appendChild(st)
  F.tapEl = el => { if (!el) return; const r = el.getBoundingClientRect(); const d = document.createElement('div'); d.className = '__tap'; d.style.left = (r.left + r.width / 2) + 'px'; d.style.top = (r.top + r.height / 2) + 'px'; document.body.appendChild(d); window.setTimeout(() => d.remove(), 420) }
  F.sc = { wait: 0, key: '', hold: false }
  // 上手い人の bot。本音を当て、乗ってきたら財布の範囲でボトル、売り切ったらお見送り。少し考えてから押す
  F.bot = () => {
    const S = F.sc, s = HC.state(); if (S.hold) return
    // 事件は撮らない（間延びする）
    if (HC.G.tb && !HC.G.tb.__noev) { HC.G.tb.__noev = 1; HC.G.tb.evQ.forEach(e => { e.done = true }) }
    if (s.mode === 'stop') { if (S.stopW == null) S.stopW = 20; if (--S.stopW <= 0) { HC.stopOk(); S.stopW = null } return }
    if (s.mode === 'intro' || s.mode === 'title' || s.mode === 'end') return
    if (s.mode === 'event') {
      if (!s.ev || s.ev.state !== 'on') { S.key = ''; return }
      if (S.key !== 'ev') { S.key = 'ev'; S.wait = s.ev.kind === 'two' ? 26 : 10 }
      if (S.wait-- > 0) return
      if (s.ev.kind === 'two') { const i = s.ev.opts.indexOf(HC.evCorrect(HC.G.ev, HC.G.tb)); F.tapEl(document.querySelectorAll('#cards .card')[i]); HC.choose(i); S.key = '' }
      else if (s.ev.shown) { F.tapEl(document.querySelectorAll('#cards .card')[0]); HC.choose(0) }
      return
    }
    if (s.mode !== 'play' || s.phase !== 'turn') { S.key = ''; return }
    const k = 'turn:' + s.guests + ':' + s.ex + ':' + s.bottles + ':' + s.kind
    if (S.key !== k) { S.key = k; S.wait = 30 }
    if (S.wait-- > 0) return
    const nb = HC.D.BOTTLE[s.tier], can = nb && s.guestSales + nb.yen <= s.walletYen
    if (!s.closing && s.tier > 0 && !can) { F.tapEl(document.querySelector('#bOut')); HC.sendOff(); S.key = ''; return }
    if (s.ready && can && !s.closing) { F.tapEl(document.querySelector('#bBottle')); HC.offerBottle(); S.key = ''; return }
    const i = s.grades.indexOf('H'); F.tapEl(document.querySelectorAll('#cards .card')[i < 0 ? 0 : i]); HC.choose(i < 0 ? 0 : i); S.key = ''
  }
})
const tick = (F, a) => {
  F.bot()
  const s = HC.state(); F.st = s
  if (!a.cond) return false
  if (F.cid !== a.id) { F.cid = a.id; F.cn = 0 } F.cn++
  return !!(0, eval)('(function(s,F,HC){const N=n=>F.cn>=n;return ' + a.cond + '})')(s, F, HC)
}
const rec = new Recorder(p, TMP)
const segs = []
let sid = 0
const seg = async (name, cond, o = {}) => { const id = ++sid; const t0 = rec.sec; await rec.run(tick, { max: 30 * (o.max || 140), ff: !!o.ff, arg: { cond, id } }); segs.push([name, o.ff ? 'ff' : 'rec', +t0.toFixed(2), +rec.sec.toFixed(2)]); console.log(name, t0.toFixed(1), rec.sec.toFixed(1)) }

await seg('タイトル', 'N(42)', { max: 3 })
await p.evaluate(() => { window.__film.tapEl(document.querySelector('#bShift')); document.querySelector('#bShift').click() })
await p.evaluate(() => { HC.G.introI = HC.D.UI.ja.intro.length; document.querySelector('#sayLine').textContent = HC.G.introL[HC.G.introI] })
await seg('店長1', 'N(42)', { max: 3 })
await p.evaluate(() => { window.__film.tapEl(document.querySelector('#bSayNext')); document.querySelector('#bSayNext').click() })
await seg('店長2', 'N(48)', { max: 3 })
await p.evaluate(() => { window.__film.tapEl(document.querySelector('#bSayNext')); document.querySelector('#bSayNext').click() })
await seg('1人目 来店と最初の当たり', 's.mode==="play" && s.ex>=1 && s.phase==="turn"', { max: 20 })
await seg('ff 1人目', 's.mode==="play" && s.phase==="turn" && s.bottles===3 && s.ready', { ff: true, max: 400 })
await seg('タワー', 's.mode==="play" && s.phase==="turn" && s.bottles===4', { max: 25 })
await seg('お見送り→リカ', 's.k==="x_live" && s.mode==="play" && s.ex>=2 && s.phase==="react" && N(1)', { max: 25 })
await seg('リカの反応', 'N(60)', { max: 4 })
await seg('ff リカ', 's.k==="x_chuni" && s.phase==="enter"', { ff: true, max: 400 })
await seg('ルシフェリア', 's.k==="x_chuni" && s.ex>=2 && s.phase==="react" && N(1)', { max: 25 })
await seg('ルシフェリアの反応', 'N(66)', { max: 4 })
await seg('ff 閉店まで', 's.closing && s.mode==="play" && s.phase==="turn"', { ff: true, max: 900 })
await seg('閉店', 's.mode==="end" && N(1)', { max: 25 })
await seg('明細', 'N(135)', { max: 8 })
console.log(JSON.stringify(segs))
const info = await p.evaluate(() => { const d = HC.G.result; return { who: d.who, spent: d.spent, rk: d.rk, guests: d.guests, bottles: HC.G.bottles, log: HC.G.log.join(' ') } })
console.log(JSON.stringify(info))
const log = await p.evaluate(() => ({ rec: window.__film.rec, gains: window.__film.gains }))
console.log('errs', errs)
await b.close(); srv.close()
const dur = rec.sec
const wav = join(TMP, 'mix.wav'), out = join(TMP, 'portrait.mp4')
mix({ rec: log.rec, gains: log.gains, dur, root: ROOT, out: wav })
encode({ frames: TMP, wav, out })
writeFileSync(join(TMP, 'segs.json'), JSON.stringify({ segs, info, dur }))
console.log(JSON.stringify({ out, tmp: TMP, info: inspect(out) }))
