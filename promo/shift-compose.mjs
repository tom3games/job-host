// 退勤まで働くモードの動画を横長（1920x1080）に組む。node promo/shift-compose.mjs <縦の動画のフォルダ>
// 真ん中に縦のゲーム画面（562x1000）・後ろに同じ映像をぼかして暗く・左に題名・右に場面ごとの字幕・最後に締めの一言
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { readFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

const ROOT = new URL('..', import.meta.url).pathname
const DIR = process.argv[2], OUT = join(homedir(), 'Desktop/バカゲー動画/job-host-taikin-1920x1080.mp4')
const { dur } = JSON.parse(readFileSync(join(DIR, 'segs.json'), 'utf8'))
const END = 3.2, TOTAL = dur + END
// 右の字幕 [始め, 終わり, 小さい行, 大きい行]
const CAPS = [
  [0.0, 4.4, '一晩だけホストに新モード', '退勤まで働く'],
  [4.4, 8.1, '19:00 入店', '姫の本音を読む'],
  [8.1, 17.5, '乗ってきたら', 'ボトルを入れる'],
  [17.5, 20.6, 'もう絞れない？', 'お見送り'],
  [20.6, 30.3, 'すぐ次の姫が座る', '配信中のリカ'],
  [30.3, 40.7, 'クセの強い姫も来る', '漆黒のルシフェリア'],
  [40.7, 45.5, '01:00', '閉店'],
  [45.5, dur, '全員の会計が', '給料明細に'],
  [dur, TOTAL, '閉店の1時まで', '何人、絞れる？'],
]
const PNG = join(DIR, 'layers'); mkdirSync(PNG, { recursive: true })
const FONT = `<link href="https://fonts.googleapis.com/css2?family=Zen+Antique&family=Zen+Kaku+Gothic+New:wght@700;900&display=block" rel="stylesheet">`
const base = `*{margin:0;box-sizing:border-box}html,body{width:1920px;height:1080px;background:transparent;overflow:hidden}`
const gold = `background:linear-gradient(180deg,#fff3c4 0%,#f4dc9a 35%,#c39a42 70%,#f1d27e 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 4px 0 #3a2508) drop-shadow(0 10px 18px rgba(0,0,0,.7))`
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1920, height: 1080 } })
const shot = async (html, f) => { await p.setContent(`<!doctype html><meta charset="utf-8">${FONT}<style>${base}</style>${html}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300); await p.screenshot({ path: join(PNG, f), omitBackground: true }) }
// 枠と左の題名（ずっと出ている）
await shot(`<style>
.win{position:absolute;left:673px;top:34px;width:574px;height:1012px;border:3px solid #d9b45f;border-radius:10px;box-shadow:0 0 0 1px #5a4213,0 24px 60px rgba(0,0,0,.75)}
.left{position:absolute;left:0;top:0;width:673px;height:1080px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px}
.ser{font:700 28px 'Zen Kaku Gothic New';letter-spacing:.18em;color:#d9b45f}
.t1{font:400 112px/1 'Zen Antique';${gold}}
.t2{font:400 118px/1 'Zen Antique';color:#ff8fb8;text-shadow:0 0 18px #ff2f7a,0 0 40px #c0145a,0 6px 0 #3a0a1e}
.line{width:300px;height:2px;background:linear-gradient(90deg,transparent,#d9b45f,transparent);margin-top:8px}
</style><div class="win"></div><div class="left"><div class="ser">1日だけ職場体験 #5</div><div class="t1">一晩だけ</div><div class="t2">ホスト</div><div class="line"></div></div>`, 'frame.png')
// 右の字幕
for (const [i, c] of CAPS.entries()) {
  const big = c[3], fs = Math.min(104, Math.floor(600 / big.length))   // 右の欄（幅673）に1行で収める
  await shot(`<style>
.r{position:absolute;left:1247px;top:0;width:673px;height:1080px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;text-align:center}
.s{font:900 40px 'Zen Kaku Gothic New';color:#fff6e0;text-shadow:0 3px 0 #000,0 0 18px rgba(0,0,0,.8);letter-spacing:.06em}
.b{font:400 ${fs}px/1.15 'Zen Antique';${gold};padding:0 20px;white-space:nowrap}
.bar{width:120px;height:6px;border-radius:3px;background:#8c1f33;box-shadow:0 0 12px #ff2f7a}
</style><div class="r"><div class="s">${c[2]}</div><div class="bar"></div><div class="b">${big}</div></div>`, `cap${i}.png`)
}
await b.close()
// ffmpeg: 最後の1コマを END 秒のばし、音は無音で足す
const inputs = ['-i', join(DIR, 'portrait.mp4'), '-loop', '1', '-i', join(PNG, 'frame.png')]
CAPS.forEach((_, i) => inputs.push('-loop', '1', '-i', join(PNG, `cap${i}.png`)))
let f = `[0:v]tpad=stop_mode=clone:stop_duration=${END},split[a][b];`
f += `[a]scale=1920:-2,crop=1920:1080,gblur=sigma=38,eq=brightness=-0.22:saturation=0.75[bg];`
f += `[b]scale=562:1000:flags=lanczos[fg];[bg][fg]overlay=679:40[v0];[v0][1:v]overlay=0:0:shortest=1[v1];`
let last = 'v1'
CAPS.forEach((c, i) => {
  const s = c[0], e = c[1], fi = 0.25
  f += `[${i + 2}:v]format=rgba,fade=t=in:st=${s}:d=${fi}:alpha=1,fade=t=out:st=${Math.max(s, e - fi)}:d=${fi}:alpha=1[c${i}];`
  f += `[${last}][c${i}]overlay=0:0:enable='between(t,${s},${e})'[w${i}];`; last = `w${i}`
})
// 締めの間も店の音を流し、頭でベルを1回（無音で終わらせない）
const NI = CAPS.length + 2
inputs.push('-stream_loop', '-1', '-i', join(ROOT, 'snd/club.mp3'), '-i', join(ROOT, 'snd/bell.mp3'))
f += `[${last}]fade=t=out:st=${TOTAL - 0.5}:d=0.5,format=yuv420p[vout];`
f += `[${NI}:a]asplit=2[bedA][bedB];[bedB]atrim=0:1.7,asetpts=PTS-STARTPTS,volume=0.3,afade=t=out:st=1.3:d=0.4[head];`
f += `[bedA]atrim=0:${END + 0.6},asetpts=PTS-STARTPTS,volume=0.32,afade=t=in:d=0.6,adelay=${Math.round((dur - 0.6) * 1000)}|${Math.round((dur - 0.6) * 1000)}[bed];`
f += `[${NI + 1}:a]volume=0.55,adelay=${Math.round(dur * 1000)}|${Math.round(dur * 1000)}[bell];`
f += `[0:a]apad=pad_dur=${END}[ga];[ga][bed][bell][head]amix=inputs=4:duration=first:normalize=0,afade=t=out:st=${TOTAL - 1.2}:d=1.2[aout]`
execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', f, '-map', '[vout]', '-map', '[aout]', '-t', String(TOTAL), '-r', '30', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', OUT], { stdio: 'inherit' })
console.log(OUT)
