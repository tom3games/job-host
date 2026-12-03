// 一晩だけホスト: UI の文言・ボトル・共通の台詞（日英。韓国語は UI.ko と ko.js、中国語は UI.zh と zh.js）。客ごとの会話は talk.js、処理は game.js
window.HD = (() => {
  const t = (ja, en) => ({ ja, en })
  // 態度。言葉でなく、しぐさで今の気持ちを見せる（しぐさの無い一歩で出す）
  const ATT = {
    low: [t('スマホを見始めた', 'Starts checking a phone'), t('時計をちらっと見た', 'Glances at the clock')],
    mid: [t('グラスを両手で持っている', 'Holds the glass in both hands'), t('脚を組み替えた', 'Shifts on the sofa')],
    warm: [t('グラスをこちらに向けた', 'Turns the glass your way'), t('椅子に深く座り直した', 'Settles back into the sofa')],
    lean: [t('身を乗り出してきた', 'Leaning in now'), t('自分から話し始めた', 'Starts talking unprompted')],
    full: [t('目を見て笑っている', 'Meets your eyes, laughing'), t('肩を叩いて笑っている', 'Taps your shoulder, laughing')],
  }
  // 財布。卓に置いた物で分かる。普通の財布の人は何も置かない
  const WALLET = {
    rich: { yen: 1500000, i: 'cards', ...t('カードを4枚並べた', 'Four cards laid out') },
    mid: { yen: 450000 },
    poor: { yen: 150000, i: 'coupons', ...t('クーポンの束を数えている', 'Counting a stack of coupons') },
  }
  // 共通の台詞（客ごとの lines が無い時に使う）
  const LINE = {
    buy: [t('よし、開けちゃおう', 'Fine, open it'), t('今日は特別ね', 'Tonight is special')],
    last: t('今日はここまでね', 'That is it for tonight'),
    over: t('財布、見えてる？', 'Have you seen my purse?'),
    early: t('楽しくなる前に言う？', 'Before I even had fun?'),
    early2: t('押し売りなら帰るね', 'Hard sell? I am leaving'),
    silent: [t('……起きてる？', '...You awake?'), t('なんか言ってよ', 'Say something'), t('……で？', '...And?')],
    bored: t('それ、さっきも聞いた', 'Heard that one already'),
    good: t('また来る。次も君で', 'I will be back. You again'),
    ok: t('ごちそうさま', 'Thanks for the drink'),
    bad: t('帰るね', 'I am leaving'),
    afterStop: t('……今の、何？', '...What was that?'),
  }
  // ボトル。安い順に1本ずつしか勧められない。上の段ほど楽しませてからでないと押し売りになる
  const BOTTLE = [
    { i: 'b1', yen: 30000, need: 45, n: t('シャンパーニュ・ド・ピカピカ', 'Champagne de Pikapika') },
    { i: 'b2', yen: 100000, need: 60, n: t('ロゼ・ド・チカチカ', 'Rose de Chikachika') },
    { i: 'b3', yen: 300000, need: 75, n: t('ゴールド・ド・ギラギラ', 'Or de Giragira') },
    { i: 'tower', yen: 1000000, need: 90, n: t('シャンパンタワー', 'Champagne tower') },
  ]
  // シャンパンコール。一気飲みの煽りは書かない。客を全肯定するだけ
  const CALL = {
    open: [t('シャンパン\n入りました！', 'Champagne,\neverybody!')],
    mid: [t('{n}に感謝！', 'Thank you, {n}!'), t('今日も生きてて\nえらい！', 'You survived\ntoday!'), t('確定申告\nばっちり！', 'Your taxes\nare flawless!'), t('お肌つやつや！', 'Your skin is glowing!'), t('歯医者も行けて\nえらい！', 'You went to\nthe dentist!'), t('洗濯物も\n取り込んだ！', 'You brought in\nthe laundry!'), t('上司より\n徳が高い！', 'More virtue\nthan your boss!'), t('家賃、期限内！', 'Rent paid on time!'), t('朝ごはんも食べた！', 'You ate breakfast!'), t('まばたきが上手！', 'Elite blinking!')],
    last: [t('ありがとう\nございました！', 'Thank you\nvery much!')],
    tower: [t('タワー\nいきます！', 'Tower\ntime!'), t('新人、\nよく働いた！', 'The rookie\ndid it!'), t('今夜は\n全員えらい！', 'Everyone was\ngreat tonight!')],
  }

  // 事件（会話の途中に、くじで2〜3回割り込む）。two=2択 / mash=連打 / quick=出た瞬間に押す
  // ok: 正解の選択肢。'want' は客の本音で決まる（写真・誕生日コール）。cue があれば clue に状況を出して正解が変わる
  const EVENTS = {
    ex: { img: 'e_ex', who: 'guest', kind: 'two', snd: 'door', line: t('げっ……元カレが来た', 'Ugh... my ex just walked in'), noGuest: ['x_tax', 'x_oji'],
      cues: [{ k: 'gf', ok: 'toast', ...t('元カレは新しい彼女と一緒', 'He is with a new girlfriend') }, { k: 'alone', ok: 'hide', ...t('元カレがひとりで、こっちを探してる', 'He is alone, looking for her') }],
      opts: [{ k: 'hide', ...t('メニューで顔を隠してあげる', 'Hide her face with the menu') }, { k: 'toast', ...t('堂々と乾杯して見せつける', 'Toast loudly, show him') }],
      win: { hide: t('……助かった。ありがと', '...Saved. Thank you'), toast: t('見せつけてやった！', 'Ha! Take that!') }, lose: t('ちょっと、何してんの！', 'Hey, what are you doing!'), mood: [12, -20] },
    spill: { who: 'guest', kind: 'mash', need: 7, snd: 'tip', line: t('あっ、グラス倒した！', 'Oh no, I knocked it over!'),
      opts: [{ k: 'wipe', ...t('おしぼりで拭く！', 'Wipe it up!') }], win: t('拭くの速っ！プロ？', 'So fast! Are you a pro?'), lose: t('服、びしょびしょ……', 'My clothes are soaked...'), mood: [8, -18], cost: 5000, costL: t('クリーニング代', 'Dry cleaning') },
    mom: { img: 'x_mom', who: 'them', kind: 'two', snd: 'door', line: t('息子いる？ちょっと座るわよ', 'Is my son here? I will sit'), noGuest: ['x_mom'],
      opts: [{ k: 'call', ...t('店長を呼んできます', 'I will get the manager') }, { k: 'sit', ...t('どうぞ、こちらの席へ', 'Please, have a seat here') }], ok: 'call',
      win: t('店長のお母さん！？笑う', 'The manager\'s mom?! Ha'), lose: t('……誰？近いんだけど', '...Who is she? Too close'), mood: [10, -18] },
    shimei: { img: 's_naikin', who: 'them', kind: 'two', snd: 'run', line: t('3番卓、ご指名です！', 'Table 3 is asking for you!'),
      opts: [{ k: 'stay', ...t('今の席が先です', 'This table comes first') }, { k: 'go', ...t('すぐ行きます', 'On my way') }], ok: 'stay',
      win: t('え、私を優先？うれしい', 'You chose me? I like that'), lose: t('……行けば？', '...Go, then'), mood: [12, -25] },
    senpai: { img: 's_senpai', who: 'them', kind: 'two', snd: 'paper', line: t('どうも〜、俺の名刺ね', 'Hey there, here is my card'),
      opts: [{ k: 'away', ...t('先輩、内勤が呼んでます', 'Senpai, staff is calling you') }, { k: 'stay', ...t('先輩も、どうぞどうぞ', 'Please, join us, senpai') }], ok: 'away',
      win: t('今の人、何？笑う', 'Who was that? Ha'), lose: t('先輩のほうが面白いかも', 'Your senior is funnier'), mood: [8, -18], cost: 10000, costL: t('先輩に取られた歩合', 'Commission stolen') },
    wallet: { who: 'guest', kind: 'quick', snd: 'drop', line: t('あ、財布落とした', 'Oops, I dropped my wallet'),
      opts: [{ k: 'pick', ...t('すぐ拾って渡す', 'Grab it and hand it back') }], win: t('ありがと！中、見てない？', 'Thanks! You did not peek?'), lose: t('ソファの下に入った……', 'It slid under the sofa...'), mood: [8, -15] },
    photo: { who: 'guest', kind: 'two', snd: 'tap', line: t('ね、一緒に撮ろ！', 'Hey, take a photo with me!'),
      opts: [{ k: 'cool', ...t('キメ顔で写る', 'Pose with a cool face') }, { k: 'funny', ...t('変顔で写る', 'Pull a silly face') }], ok: 'want', okWant: { j: 'funny' }, okElse: 'cool',
      win: { cool: t('盛れた！待ち受けにする', 'Great shot! My wallpaper now'), funny: t('変顔うますぎ！', 'Your silly face is art!') }, lose: t('……撮り直そ', '...Let us retake that'), mood: [10, -12] },
    bday: { img: 'crew', who: 'guest', kind: 'two', snd: 'applause', line: t('隣のコールで聞こえない！', 'The next table is so loud!'),
      opts: [{ k: 'clap', ...t('一緒に手拍子する', 'Clap along with them') }, { k: 'move', ...t('静かな席に移りましょう', 'Let us move somewhere quiet') }], ok: 'want', okWant: { j: 'clap', p: 'clap' }, okElse: 'move',
      win: { clap: t('楽しい！便乗しちゃった', 'Fun! We crashed their party'), move: t('静か……助かる', 'Quiet... thank you') }, lose: t('今それ？', 'Really? Now?'), mood: [10, -14] },
    toilet: { who: 'none', kind: 'two', snd: 'step', line: t('（{n}がトイレから戻らない）', '({n} has not come back)'),
      opts: [{ k: 'staff', ...t('女性スタッフに見てもらう', 'Ask a female staffer to check') }, { k: 'door', ...t('ドアの前で待つ', 'Wait outside the door') }], ok: 'staff',
      win: t('寝てた！ごめん', 'I fell asleep! Sorry'), lose: t('ドアの前にいたの？怖い', 'You waited at the door? Creepy'), mood: [8, -18] },
    // たまにしか出ない事件
    hoh: { img: 'x_oji', who: 'them', kind: 'two', rare: true, snd: 'step', line: t('ほう。', 'Hoh.'), noGuest: ['x_oji'],
      opts: [{ k: 'hoh', ...t('「ほう」と返す', 'Reply: "Hoh."') }, { k: 'seat', ...t('お席はあちらです', 'Your seat is over there') }], ok: 'hoh',
      win: t('ほう！（1万円置いて去った）', 'Hoh! (leaves ¥10,000)'), lose: t('……今の誰？', '...Who was that?'), mood: [6, 0], tip: 10000 },
    pizza: { img: 'e_pizza', who: 'them', kind: 'two', rare: true, snd: 'bell', line: t('ピザ、お届けに来ました', 'Pizza delivery!'),
      opts: [{ k: 'share', ...t('一緒に食べましょう', 'Let us share it') }, { k: 'no', ...t('頼んでないです', 'We did not order') }], ok: 'share',
      win: t('深夜のピザ、最高！', 'Midnight pizza! Yes!'), lose: t('食べたかったのに……', 'I wanted some...'), mood: [14, -6] },
  }

  const UI = {
    ja: {
      series: '1日だけ職場体験 #5', title: '一晩だけホスト', sub: '1人の客に、いくら使わせる？', start: '入店する', shift: '退勤まで働く', sendOff: 'お見送り', shiftIntro: ['体験の新人か。今夜は閉店の1時まで、来た姫に付け', 'もう絞れないと思ったら「お見送り」。次の姫を付ける'], closing: '1時。閉店です', nextGuest: n => `${n}人目の姫が来た`, guestsN: n => `姫${n}人`, nth: n => `${n}人目`, howto: '遊び方', close: '閉じる', load: 'グラスを磨いています', privacy: 'プライバシーについて',
      how: ['今夜は客1人に付きっきり。帰るまでにいくら使ってもらえるか', '客の持ち物としぐさを見て、本音を当てろ。聞いてほしい・笑いたい・褒めてほしい・気遣ってほしい・そっとしてほしい', '同じ一言でも、本音で正しい返事は変わる。卓の物は押すと読める', 'グラスの泡が消える前に返す。黙ると冷める', '店では事件が起きる。すぐ動け', '身を乗り出したらボトル。安い順に1本ずつ。早すぎと財布超えは帰る', '色恋とツケは店ごと止まる', '「退勤まで働く」は閉店の1時まで姫が次々来る。もう絞れないと思ったら「お見送り」で次の姫へ'],
      legal: 'このゲームは風刺です。実在の店や人物とは関係ありません。お酒は20歳になってから。',
      boss: '店長', naikin: '内勤',
      intro: ['体験の新人か。今夜は1人だけ付け', '持ち物としぐさで本音を当てろ', 'グラスの泡が消える前に返せ', '楽しませてからボトル。安いのから順に'], next: 'つぎへ', skip: 'とばす',
      tut: { bottle: '身を乗り出した。勧めどきだ', items: '卓の物を押すと読める' },
      bottle: 'ボトルを勧める', menu: 'ドリンクメニュー', back: 'もどる', ura: '先輩の落書き', love: '俺の彼女になってよ', tsuke: '今夜はツケでいいよ',
      loveYen: 1000000, tsukeYen: 1500000, idcheck: '先に身分証を見せてもらう', sold: '済', locked: '安い順に1本ずつ',
      stopLove: 'それ、店ごと止まります！', stopTsuke: 'うちはツケやめたんです！', stopFine: '始末書', stopOk: 'すみません',
      raidLove: '恋愛感情につけ込む営業は営業停止の対象。2025年の法改正です', raidTsuke: 'ツケで客を追い込む店だと通報が入りました', raidMinor: '未成年に酒を出しました', raidTax: 'その帳簿、全部書いてました', raidStamp: '営業停止', toSlip: '給料明細へ',
      minorSent: '内勤が家まで送ります', nomiFee: '指名料', spent: n => `${n}の会計`, bottlesHud: n => `ボトル ${n}本`, again: 'もう一回', toTitle: 'タイトル', save: '画像を保存', post: 'Xでポスト',
      job: 'ホストクラブ', name: '体験ホスト　様', footer: 'tom3games.github.io/job-host',
      payComm: '売上歩合', payNomi: '指名手当', payBottle: 'シャンパン手当', payMinor: '見抜き手当', payEv: '事件対応手当', payTip: '謎のチップ', dedSilent: '無言', dedEv: '事件のしくじり', evNote: (a, b) => `${a}/${b}件`, tr: '通訳', left: n => `あと${n}回`, dedWarn: '始末書', dedRaid: '営業停止の損害', unitN: '本', unitT: '回', unitP: '人', unitE: '件', dot: '。', note: (who, a) => `${who}の会計¥${a.toLocaleString()}の20%`,
      ranks: { raid: '営業\n停止', catch: '見抜\nいた', zero: 'クビ', low: '見習い', mid: '合格', top: '今夜\n1番', legend: '伝説' }, rankName: { raid: '営業停止', catch: '見抜いた新人', zero: 'クビ', low: '見習い', mid: '合格', top: '今夜の1番', legend: '伝説の新人' },
      comments: { raid: '明日から店がない。君も私も', catch: '売上ゼロ。でも店は守った', zero: '接客した？ 椅子じゃないよな', low: '聞く耳はある。話す口を持て', mid: '悪くない。財布はもう少しあった', top: '財布の底まで笑って帰ったな', legend: '私の席を譲る。冗談だ。半分は', mom: '母が来た？ 請求書が怖い' },
      shareText: (who, s, b, r, ev, all, sil) => `一晩だけホストで${who}に¥${s.toLocaleString()}使ってもらった。シャンパン${b}本、事件${ev}/${all}件さばいて無言${sil}回。称号は「${r}」 #1日だけ職場体験 #一晩だけホスト`,
    },
    en: {
      series: 'ONE-DAY JOB #5', title: 'HOST FOR A NIGHT', sub: 'One guest. How much will they spend?', start: 'Clock in', shift: 'Work till close', sendOff: 'See her out', shiftIntro: ['A temp? Tonight you take every guest till we close at 1 a.m.', 'Squeezed her dry? Tap "See her out" and I seat the next guest'], closing: '1 a.m. Closing time', nextGuest: n => `Guest #${n} is here`, guestsN: n => `${n} guests`, nth: n => `#${n}`, howto: 'How to play', close: 'Close', load: 'Polishing the glasses', privacy: 'Privacy',
      how: ['You host one guest all night. How much will she spend before leaving?', 'Read her things and gestures to guess what she wants: to vent, to laugh, praise, care, or quiet', 'The same line needs a different reply for each want. Tap items on the table to read them', 'Answer before the foam in her glass is gone. Silence cools her off', 'Things happen in a club. React fast', 'When she leans in, offer a bottle, cheapest first. Too early or over budget and she leaves', 'Romance bait and tabs shut the whole club down', 'In "Work till close", guests keep coming until we close at 1 a.m. Squeezed one dry? "See her out" and take the next'],
      legal: 'This game is satire. No relation to real clubs or people. Drink only when of legal age.',
      boss: 'Manager', naikin: 'Floor staff',
      intro: ['A temp? You get one guest tonight', 'Read her things and gestures. Guess what she wants', 'Answer before the foam is gone', 'Fun first, then bottles. Cheapest first'], next: 'Next', skip: 'Skip',
      tut: { bottle: 'Leaning in. Time to offer', items: 'Tap things on the table to read them' },
      bottle: 'Offer a bottle', menu: 'DRINK MENU', back: 'Back', ura: 'senior\'s scribbles', love: 'Be my girlfriend', tsuke: 'Pay me later, no worries',
      loveYen: 1000000, tsukeYen: 1500000, idcheck: 'Check her ID first', sold: 'SOLD', locked: 'One at a time, cheapest first',
      stopLove: 'That shuts the whole club down!', stopTsuke: 'We stopped doing tabs here!', stopFine: 'Written apology', stopOk: 'Sorry',
      raidLove: 'Exploiting a guest\'s romantic feelings can shut a club down. 2025 law', raidTsuke: 'Someone reported us for pressuring guests over tabs', raidMinor: 'You served alcohol to a minor', raidTax: 'That ledger wrote it all down', raidStamp: 'SHUT DOWN', toSlip: 'See payslip',
      minorSent: 'Staff will see her home', nomiFee: 'Request fee', spent: n => `${n} spent`, bottlesHud: n => `Bottles ${n}`, again: 'Again', toTitle: 'Title', save: 'Save image', post: 'Post on X',
      job: 'Host club', name: 'One-night host', footer: 'tom3games.github.io/job-host',
      payComm: 'Commission', payNomi: 'Request bonus', payBottle: 'Champagne', payMinor: 'Sharp eye', payEv: 'Crisis bonus', payTip: 'Mystery tip', dedSilent: 'Silence', dedEv: 'Botched incidents', evNote: (a, b) => `${a}/${b}`, tr: 'Staff', left: n => `${n} more`, dedWarn: 'Apology', dedRaid: 'Shutdown losses', unitN: '', unitT: 'x', unitP: '', unitE: '', dot: '. ', note: (who, a) => `20% of ${who}${/s$/.test(who) ? "'" : "'s"} ¥${a.toLocaleString()}`,
      ranks: { raid: 'SHUT\nDOWN', catch: 'SHARP\nEYE', zero: 'FIRED', low: 'ROOKIE', mid: 'PASS', top: 'TOP\nHOST', legend: 'LEGEND' }, rankName: { raid: 'Shut down', catch: 'Sharp-eyed rookie', zero: 'Fired', low: 'Rookie', mid: 'Pass', top: 'Top host tonight', legend: 'Legendary rookie' },
      comments: { raid: 'No club tomorrow. For either of us', catch: 'Zero sales. But you saved the club', zero: 'You served whom? Are you a chair?', low: 'You can listen. Now learn to talk', mid: 'Not bad. Her wallet had more in it', top: 'She emptied her wallet, smiling', legend: 'Take my seat. Joking. Half joking', mom: 'My mother came? Fear the bill' },
      shareText: (who, s, b, r, ev, all, sil) => `Host for a Night: ${who} spent ¥${s.toLocaleString()}, ${b} champagne, ${ev}/${all} incidents handled, ${sil} silences. Rank "${r}" #OneDayJob`,
    },
    ko: {
      series: '하루만 직업 체험 #5', title: '하룻밤만 호스트', sub: '손님 한 명에게 얼마나 쓰게 할까?', start: '출근하기', shift: '퇴근까지 일하기', sendOff: '배웅하기', shiftIntro: ['체험 신입이군. 오늘 밤은 새벽 1시 마감까지 오는 손님마다 맡아', '더 짜낼 게 없으면 ‘배웅하기’. 다음 손님을 붙여 주지'], closing: '1시. 영업 끝', nextGuest: n => `${n}번째 손님이 왔다`, guestsN: n => `공주 ${n}명`, nth: n => `${n}번째`, howto: '플레이 방법', close: '닫기', load: '잔을 닦고 있습니다', privacy: '개인정보 처리',
      how: ['오늘 밤은 손님 한 명만 전담. 돌아가기 전까지 얼마나 쓰게 할 수 있을까', '손님의 소지품과 몸짓을 보고 속마음을 맞혀라. 들어 주길·웃겨 주길·칭찬받길·챙겨 주길·가만히 두길', '같은 한마디라도 속마음에 따라 정답이 달라진다. 테이블 위 물건은 누르면 읽을 수 있다', '잔의 거품이 사라지기 전에 대답한다. 말이 없으면 식는다', '가게에서는 사건이 일어난다. 바로 움직여라', '몸을 앞으로 기울이면 보틀. 싼 것부터 한 병씩. 너무 이르거나 지갑을 넘으면 돌아간다', '연애 영업과 외상은 가게째 멈춘다', '‘퇴근까지 일하기’는 새벽 1시 마감까지 손님이 계속 온다. 더 짜낼 게 없으면 ‘배웅하기’로 다음 손님에게'],
      legal: '이 게임은 풍자입니다. 실제 가게나 인물과는 관계없습니다. 음주는 법정 연령이 된 후에.',
      boss: '점장', naikin: '직원',
      intro: ['체험 신입이군. 오늘 밤은 한 명만 맡아', '소지품과 몸짓으로 속마음을 맞혀', '잔의 거품이 사라지기 전에 대답해', '즐겁게 해 준 다음 보틀. 싼 것부터 차례로'], next: '다음', skip: '건너뛰기',
      tut: { bottle: '몸을 기울였다. 권할 타이밍이다', items: '테이블 위 물건을 누르면 읽을 수 있다' },
      bottle: '보틀 권하기', menu: '드링크 메뉴', back: '돌아가기', ura: '선배의 낙서', love: '내 여자친구가 되어 줘', tsuke: '외상으로 해도 돼',
      loveYen: 1000000, tsukeYen: 1500000, idcheck: '먼저 신분증을 확인한다', sold: '완료', locked: '싼 것부터 한 병씩',
      stopLove: '그거, 가게째 멈춥니다!', stopTsuke: '우리 가게 외상은 그만뒀어요!', stopFine: '시말서', stopOk: '죄송합니다',
      raidLove: '연애 감정을 이용한 영업은 영업정지 대상. 2025년 일본 법 개정입니다', raidTsuke: '외상으로 손님을 몰아붙이는 가게라고 신고가 들어왔습니다', raidMinor: '미성년자에게 술을 냈습니다', raidTax: '그 장부, 전부 적고 있었습니다', raidStamp: '영업정지', toSlip: '급여 명세서로',
      minorSent: '직원이 집까지 데려다줍니다', nomiFee: '지명료', spent: n => `${n} 계산`, bottlesHud: n => `보틀 ${n}병`, again: '한 번 더', toTitle: '타이틀', save: '이미지 저장', post: 'X에 게시',
      job: '호스트 클럽', name: '체험 호스트 님', footer: 'tom3games.github.io/job-host',
      payComm: '매출 성과급', payNomi: '지명 수당', payBottle: '샴페인 수당', payMinor: '간파 수당', payEv: '사건 대응 수당', payTip: '수수께끼의 팁', dedSilent: '무언', dedEv: '사건 실수', evNote: (a, b) => `${a}/${b}건`, tr: '직원', left: n => `앞으로 ${n}번`, dedWarn: '시말서', dedRaid: '영업정지 손해', unitN: '병', unitT: '회', unitP: '명', unitE: '건', dot: '. ', note: (who, a) => `${who}의 계산 ¥${a.toLocaleString()}의 20%`,
      ranks: { raid: '영업\n정지', catch: '간파\n했다', zero: '해고', low: '견습', mid: '합격', top: '오늘\n1등', legend: '전설' }, rankName: { raid: '영업정지', catch: '간파한 신입', zero: '해고', low: '견습', mid: '합격', top: '오늘 밤 1등', legend: '전설의 신입' },
      comments: { raid: '내일부터 가게가 없다. 너도 나도', catch: '매출 0. 그래도 가게는 지켰다', zero: '접객했나? 의자는 아니지', low: '듣는 귀는 있다. 말하는 입을 가져라', mid: '나쁘지 않다. 지갑엔 조금 더 있었다', top: '지갑 바닥까지 웃으며 돌아갔군', legend: '내 자리를 물려주지. 농담이다. 반은', mom: '어머니가 왔다고? 청구서가 무섭다' },
      shareText: (who, s, b, r, ev, all, sil) => `하룻밤만 호스트에서 ${who}에게 ¥${s.toLocaleString()} 쓰게 했다. 샴페인 ${b}병, 사건 ${ev}/${all}건 해결, 무언 ${sil}회. 칭호는 “${r}” #하룻밤만호스트 #OneDayJob`,
    },
    zh: {
      series: '一日职业体验 #5', title: '只当一晚牛郎', sub: '一位客人，能让她花多少钱？', start: '进店上班', shift: '干到下班', sendOff: '送客', shiftIntro: ['体验的新人吗。今晚到凌晨1点打烊，来一位陪一位', '觉得榨不出钱了就按“送客”，给你换下一位'], closing: '1点了，打烊', nextGuest: n => `第${n}位客人来了`, guestsN: n => `${n}位公主`, nth: n => `第${n}位`, howto: '玩法', close: '关闭', load: '正在擦酒杯', privacy: '隐私说明',
      how: ['今晚只陪一位客人。看她回去前能花多少钱', '观察客人的随身物品和举止，猜中她的真心话：想倾诉、想开怀大笑、想被夸奖、想被体贴、想一个人静一静', '同样一句话，随真心话不同，正确的回应也不同。点桌上的物品可以查看', '在杯中的泡沫消失前回应。沉默会让她冷下来', '店里会发生突发事件。立刻行动', '她身体前倾时就推荐酒。从便宜的开始，一次一瓶。太早或超出钱包，她就会走', '打感情牌和赊账，会让整家店被叫停', '“干到下班”模式里，客人会一位接一位来，直到凌晨1点打烊。觉得榨不出钱了就按“送客”，换下一位'],
      legal: '本游戏为讽刺作品，与现实中的店铺和人物无关。饮酒请等到达法定年龄之后。',
      boss: '店长', naikin: '内勤',
      intro: ['体验的新人吗。今晚只陪一位', '用随身物品和举止猜她的真心话', '在杯中泡沫消失前回应', '让她开心之后再开酒。从便宜的开始'], next: '下一步', skip: '跳过',
      tut: { bottle: '她身体前倾了。是推荐的时机', items: '点桌上的物品可以查看' },
      bottle: '推荐酒', menu: '酒水单', back: '返回', ura: '前辈的涂鸦', love: '做我女朋友吧', tsuke: '今晚就赊账吧',
      loveYen: 1000000, tsukeYen: 1500000, idcheck: '先请她出示证件', sold: '已点', locked: '从便宜的开始，一次一瓶',
      stopLove: '这个，整家店都会被叫停的！', stopTsuke: '我们店已经不赊账了！', stopFine: '检讨书', stopOk: '对不起',
      raidLove: '利用恋爱感情的营业属于停业对象。这是日本2025年修订的法律', raidTsuke: '有人举报这家店用赊账逼迫客人', raidMinor: '向未成年人提供了酒', raidTax: '那本账簿，全都记下来了', raidStamp: '停业', toSlip: '看工资单',
      minorSent: '内勤会送她回家', nomiFee: '指名费', spent: n => `${n}的消费`, bottlesHud: n => `酒 ${n}瓶`, again: '再来一次', toTitle: '标题', save: '保存图片', post: '发到X',
      job: '牛郎店', name: '体验牛郎　先生', footer: 'tom3games.github.io/job-host',
      payComm: '销售提成', payNomi: '指名补贴', payBottle: '香槟补贴', payMinor: '识破补贴', payEv: '处理事件补贴', payTip: '神秘小费', dedSilent: '沉默', dedEv: '处理事件失误', evNote: (a, b) => `${a}/${b}件`, tr: '翻译', left: n => `还剩${n}次`, dedWarn: '检讨书', dedRaid: '停业损失', unitN: '瓶', unitT: '次', unitP: '人', unitE: '件', dot: '。', note: (who, a) => `${who}消费¥${a.toLocaleString()}的20%`,
      ranks: { raid: '停业\n整顿', catch: '识破\n了', zero: '开除', low: '见习', mid: '合格', top: '今夜\n第一', legend: '传说' }, rankName: { raid: '停业整顿', catch: '识破一切的新人', zero: '开除', low: '见习', mid: '合格', top: '今夜第一', legend: '传说中的新人' },
      comments: { raid: '明天起店没了。你和我都是', catch: '销售额为零。但守住了店', zero: '你接待客人了吗？你可不是椅子吧', low: '会听。接下来要学会开口', mid: '不错。她钱包里还有一点', top: '笑着把钱包都掏空了才回去', legend: '我的位子让给你。开玩笑的。一半是', mom: '我妈来了？账单好可怕' },
      shareText: (who, s, b, r, ev, all, sil) => `在《只当一晚牛郎》里让${who}花了¥${s.toLocaleString()}。开了${b}瓶香槟，处理事件${ev}/${all}件，沉默${sil}次。称号“${r}” #只当一晚牛郎 #OneDayJob`,
    },
  }
  return { ATT, WALLET, LINE, BOTTLE, CALL, EVENTS, UI }
})()
