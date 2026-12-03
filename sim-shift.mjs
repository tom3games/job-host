// 退勤まで（19:00〜01:00）の遊び方ごとの売上と人数。node sim-shift.mjs [回数]（音は出さない）
// 読むbotは sim.mjs と同じ（画面に出ている物だけを使う・1手1.5〜3秒）。違いは「お見送り」を押すかどうか
import './mute-auto.mjs'
import { chromium } from 'playwright'
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
import { spawn } from 'node:child_process'
const N = +(process.argv[2] || 8), PORT = 5867
const srv = spawn(process.execPath, ['server.mjs'], { cwd: import.meta.dirname, env: { ...process.env, PORT: String(PORT) } }); await new Promise(r => setTimeout(r, 400))
const b = await chromium.launch(MUTE_LAUNCH), ctx = await b.newContext({ locale: 'ja-JP', viewport: { width: 390, height: 844 } }); await muteContext(ctx)
await ctx.addInitScript(() => { try { localStorage.setItem('jh_played', '1'); localStorage.setItem('jh_tut_i', '1'); localStorage.setItem('jh_tut', '1') } catch (e) {} })
const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGEERROR', e.message)); await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__hcReady)
const LIB = `
  const guess = () => { let w = ['l','j','p','q','s']; for (const s of s_.itemsW) w = w.filter(x => s.includes(x)); if (w.length > 1 && s_.gestW) { const v = w.filter(x => s_.gestW.includes(x)); if (v.length) w = v } return w[0] }
  const budget = s_.wallet === 'cards' ? 1500000 : s_.wallet === 'coupons' || s_.gag === 'tax' ? 150000 : 450000
  const next = HC.D.BOTTLE[s_.tier], canPay = next && s_.guestSales + next.yen <= budget && !s_.said
  const pickStyle = st => { if (s_.kind === 'free' || s_.kind === 'kanojo') return s_.styles.indexOf('r'); return s_.styles.indexOf(st) }
  const evAnswer = (want) => { const e = s_.ev, E = HC.D.EVENTS[e.k]
    if (e.cue) return E.cues.find(c => c.k === e.cue).ok
    if (E.ok === 'want') return E.okWant[want] || E.okElse
    return E.ok }
  const talkRead = () => { if (s_.young && !s_.checked && s_.styles.includes('i')) return HC.choose(s_.styles.indexOf('i')); if (s_.ready && canPay) return HC.offerBottle(); const i = pickStyle(guess()); HC.choose(i < 0 ? 0 : i) }
`
const BOTS = {
  read: `talkRead()`,                                                     // お見送りを押さない（姫が自分で帰るまで）
  kick: `if (!canPay && s_.tier > 0 && !s_.closing) return HC.sendOff(); talkRead()`,   // 財布で買える段を売り切ったら次の姫へ
  kickPoor: `if (s_.wallet === 'coupons' && !s_.closing) return HC.sendOff(); if (!canPay && s_.tier > 0 && !s_.closing) return HC.sendOff(); talkRead()`,
  kickAll: `if (!s_.closing && HC.sendOff()) return; talkRead()`,         // 座ったらすぐ帰す（連打）
  nothing: ``,
}
const out = {}
for (const [name, bot] of Object.entries(BOTS)) {
  const res = []
  for (let seed = 1; seed <= N; seed++) {
    res.push(await p.evaluate(([LIB, bot, seed]) => {
      HC.dbg.pause(true); HC.start(seed * 7919, { skipIntro: true, shift: true })
      let rs = seed * 991 + 7; const mem = { r: () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296 } }
      const talk = new Function('s_', 'mem', LIB + bot), lib = new Function('s_', LIB + 'return { guess, evAnswer }')
      let wait = 0, g = 0, lastK = '', t0 = HC.G.t, mashAt = 0
      while (g++ < 900000) {
        HC.dbg.step(6); const s = HC.state()
        if (s.mode === 'stop') { HC.stopOk(); continue }
        if (s.mode === 'call') continue
        if (s.mode === 'raid' || s.mode === 'end') break
        const key = s.mode + ':' + s.guests + ':' + s.ex + ':' + s.kind + ':' + s.phase + ':' + s.bottles + ':' + s.strikes + ':' + s.warns + ':' + s.checked + ':' + (s.ev ? s.ev.k + s.ev.shown : '')
        if (s.mode === 'event') {
          if (s.ev.state !== 'on') { lastK = key; continue }
          if (key !== lastK) { lastK = key; wait = Math.round((s.ev.kind === 'mash' ? 0.6 : s.ev.kind === 'quick' ? 0.5 : 1.5 + mem.r() * 1.5) * 10) }
          if (wait-- > 0) continue
          if (s.ev.kind === 'mash') { if (HC.G.t - mashAt >= 0.2) { HC.choose(0); mashAt = HC.G.t } continue }
          if (s.ev.kind === 'quick') { if (s.ev.shown) HC.choose(0); continue }
          const L = lib(s); HC.choose(s.ev.opts.indexOf(L.evAnswer(L.guess()))); continue
        }
        if (s.mode !== 'play' || s.phase !== 'turn') { lastK = key; continue }
        if (key !== lastK) { lastK = key; wait = Math.round((1.5 + mem.r() * 1.5) * 10) }
        if (wait-- > 0) continue
        if (!bot) continue
        talk(s, mem); lastK = ''
      }
      const secs = HC.G.t - t0
      if (HC.state().mode === 'raid') HC.result()
      HC.dbg.step(150); const s = HC.state()
      return { sales: s.sales, rk: s.rk, guests: HC.G.result ? HC.G.result.guests : 0, secs: Math.round(secs), ended: s.ended, net: s.net, clock: s.sMin }
    }, [LIB, bot, seed]))
  }
  if (process.env.LOG) res.forEach((r, i) => console.log(' ', name, i + 1, JSON.stringify(r)))
  const avg = f => res.reduce((a, r) => a + f(r), 0) / res.length, tally = {}
  for (const r of res) tally[r.rk] = (tally[r.rk] || 0) + 1
  out[name] = { avg: Math.round(avg(r => r.sales)), min: Math.min(...res.map(r => r.sales)), max: Math.max(...res.map(r => r.sales)), net: Math.round(avg(r => r.net)), guests: +avg(r => r.guests).toFixed(1), secs: Math.round(avg(r => r.secs)), tally }
  console.log(name.padEnd(9), JSON.stringify(out[name]))
}
const fails = []
if (out.kick.avg <= out.read.avg) fails.push(`お見送りを使っても売上が増えない kick ${out.kick.avg} <= read ${out.read.avg}`)
if (out.kickAll.avg >= out.read.avg * 0.5) fails.push(`座らせてすぐ帰すだけで稼げる kickAll ${out.kickAll.avg}`)
if (out.nothing.max !== 0 || (out.nothing.tally.zero || 0) !== N) fails.push('何もしないが売上0・クビでない ' + JSON.stringify(out.nothing))
for (const [n, v] of Object.entries(out)) if (v.secs > 600) fails.push(`${n} の長さが10分を超えた ${v.secs}秒`)
console.log(fails.length ? '\nNG\n' + fails.join('\n') : '\nOK: お見送りで次の姫へ回すと稼げる・すぐ帰すだけでは稼げない・何もしないは0・10分以内')
await b.close(); srv.kill()
process.exit(fails.length ? 1 : 0)
