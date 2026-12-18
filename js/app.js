(() => {
'use strict';

const D = window.DATA;
const app = document.getElementById('app');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ri = n => Math.floor(Math.random() * n);
const rand = a => a[ri(a.length)];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, n) => shuffle(a).slice(0, n);
const PRAISE = ['Great!', 'Well done!', 'Yes!', 'Super!', 'Correct!', 'Brilliant!'];
const SOUND = Object.fromEntries(D.letters.map(x => [x.l, x.sound]));
const letterName = l => (l === 'a' ? 'ay' : l.toUpperCase());

/* ---------- saved progress (this browser only) ---------- */
const KEY = 'english-steps-v1';
const store = (() => {
  const base = { stars: {}, rate: 0.85, rec: null };
  try { return { ...base, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return base; }
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* storage blocked */ } };
const starsOf = id => store.stars[id] || 0;
const setStars = (id, n) => { if (n > starsOf(id)) { store.stars[id] = n; save(); } };
const starHtml = n => `<span class="stars" aria-label="${n} of 3 stars">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;
const starsFor = (score, total) => { const r = score / total; return r >= 0.9 ? 3 : r >= 0.6 ? 2 : 1; };

/* ---------- timers that are cleared when the view changes ---------- */
let timers = [];
const later = (fn, ms) => { timers.push(setTimeout(fn, ms)); };
const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

/* ---------- speech and sound effects ---------- */
const synth = window.speechSynthesis;
let voice = null;
function pickVoice() {
  if (!synth) return;
  const vs = synth.getVoices().filter(v => /^en/i.test(v.lang));
  voice = vs.find(v => /samantha|google us english|aria|jenny|zira/i.test(v.name))
    || vs.find(v => /en[-_]US/i.test(v.lang)) || vs[0] || null;
}
if (synth) { pickVoice(); synth.addEventListener?.('voiceschanged', pickVoice); }

function say(parts, opts = {}) {
  if (!synth) { toast('This browser cannot speak. Try Chrome, Edge or Safari.'); opts.onend?.(); return; }
  synth.cancel();
  const list = Array.isArray(parts) ? parts : [parts];
  list.forEach((t, i) => {
    const u = new SpeechSynthesisUtterance(t);
    u.lang = 'en-US';
    if (voice) u.voice = voice;
    u.rate = opts.rate ?? store.rate;
    if (opts.onstart) u.onstart = () => opts.onstart(i);
    if (i === list.length - 1 && opts.onend) u.onend = () => opts.onend();
    synth.speak(u);
  });
}

let actx;
function tone(ok) {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime;
    (ok ? [660, 880] : [240, 190]).forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain(), s = t + i * 0.12;
      o.type = ok ? 'sine' : 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.18, s + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.2);
      o.connect(g).connect(actx.destination);
      o.start(s); o.stop(s + 0.22);
    });
  } catch { /* no audio */ }
}

let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('on'), 2400);
}

// Any element with data-say="text|more text" speaks when clicked.
document.addEventListener('click', e => {
  const b = e.target.closest('[data-say]');
  if (b) say(b.dataset.say.split('|'));
});

/* ---------- levels and their activities ---------- */
const LEVELS = [
  {
    id: 'alphabet', short: 'Starter', name: 'Letters and sounds', glyph: 'Aa',
    blurb: 'English has 26 letters. Every letter has a name (B is called "bee") and a sound (b says /b/, as in ball). Learn both: the sounds are what help you read.',
    acts: [
      { id: 'learn', kind: 'Lesson', name: 'Alphabet board', desc: 'Tap a letter to see it, hear its name and sound, and meet a word that starts with it.', run: alphabetBoard },
      { id: 'listen', kind: 'Game', name: 'Listen and pick', desc: 'Hear a sound, then find the letter that makes it.', run: soundQuiz },
      { id: 'first', kind: 'Game', name: 'First letter', desc: 'Look at the picture and listen. Which letter does the word start with?', run: firstLetter },
      { id: 'pairs', kind: 'Game', name: 'Big and small letters', desc: 'A memory game: turn the cards and match each capital letter with its small letter.', run: letterPairs },
    ],
  },
  {
    id: 'blending', short: 'Beginner', name: 'Blending sounds', glyph: 'c·a·t',
    blurb: 'Say the sound of each letter, then push the sounds together quickly: /c/ /a/ /t/ makes "cat". This is called blending, and it is how you read new words.',
    acts: [
      { id: 'blend', kind: 'Lesson', name: 'Blend the sounds', desc: 'Tap each letter to hear its sound, then watch the sounds join into a word.', run: blendLesson },
      { id: 'hear', kind: 'Game', name: 'Hear and choose', desc: 'Listen to a word and pick the one you hear from words that sound alike.', run: hearChoose },
      { id: 'missing', kind: 'Game', name: 'Missing sound', desc: 'One letter is missing. Look at the picture and choose the missing sound.', run: missingSound },
    ],
  },
  {
    id: 'words', short: 'Elementary', name: 'Simple words', glyph: 'apple',
    blurb: 'Read everyday words and learn what they mean. Look at the picture, read the word, hear it, and see it used in a short sentence.',
    acts: [
      { id: 'cards', kind: 'Lesson', name: 'Word cards', desc: 'Learn 52 everyday words by topic, with a picture, a simple meaning and an example sentence.', run: flashcards },
      { id: 'match', kind: 'Game', name: 'Picture match', desc: 'Match each picture with its word.', run: pictureMatch },
      { id: 'bingo', kind: 'Game', name: 'Word bingo', desc: 'Listen to the caller and mark the word on your card. Get four in a line for bingo!', run: bingo },
      { id: 'search', kind: 'Puzzle', name: 'Word search', desc: 'Find six hidden words in the letter grid. They go across or down.', run: wordSearch },
      { id: 'scramble', kind: 'Puzzle', name: 'Unscramble the word', desc: 'The letters are mixed up. Put them in the right order.', run: unscramble },
    ],
  },
  {
    id: 'sentences', short: 'Pre-intermediate', name: 'Making sentences', glyph: 'I run.',
    blurb: 'Put words together to make a sentence. A sentence tells us who does something and what they do. It starts with a capital letter and ends with a full stop.',
    acts: [
      { id: 'parts', kind: 'Lesson', name: 'Parts of a sentence', desc: 'See the who, does what and what or where parts of a sentence, then build your own.', run: partsLesson },
      { id: 'jumbled', kind: 'Game', name: 'Jumbled sentences', desc: 'The words are mixed up. Tap them in the right order to make a sentence.', run: jumbled },
      { id: 'blanks', kind: 'Quiz', name: 'Fill the gap', desc: 'Choose the word that finishes the sentence.', run: fillBlank },
      { id: 'picture', kind: 'Game', name: 'Picture and sentence', desc: 'Look at the picture and choose the sentence that matches it.', run: picSentence },
    ],
  },
  {
    id: 'reading', short: 'Intermediate', name: 'Reading paragraphs', glyph: 'Story',
    blurb: 'Read short stories, hear them read aloud and answer questions to show you understand them. Tap any word in a story to hear it.',
    acts: [
      { id: 'stories', kind: 'Reading', name: 'Story time', desc: 'Six short stories, from easy to harder, each with questions about what you read.', run: stories },
      { id: 'order', kind: 'Puzzle', name: 'Story order', desc: 'Put the sentences of a story in the right order.', run: storyOrder },
    ],
  },
];
const levelStars = L => Math.floor(L.acts.reduce((n, a) => n + starsOf(`${L.id}-${a.id}`), 0) / L.acts.length);

/* ---------- views ---------- */
function route() {
  synth?.cancel();
  clearTimers();
  const [lv, act] = location.hash.slice(1).split('-');
  const L = LEVELS.find(x => x.id === lv);
  const A = L && act && L.acts.find(a => a.id === act);
  if (!L) home(); else if (A) activity(L, A); else level(L);
  window.scrollTo(0, 0);
}

function home() {
  app.innerHTML = `
  <section class="hero"><div class="wrap">
    <h1>Learn English one step at a time</h1>
    <p>Start with letters and their sounds. Then blend sounds into words, learn what words mean, build sentences and read short stories. Choose your level to begin.</p>
    <nav class="path" aria-label="Levels">${LEVELS.map((L, i) => `
      <a class="step ${store.rec === L.id ? 'rec' : ''}" href="#${L.id}" style="--c:var(--l${i + 1})">
        <span class="glyph">${L.glyph}</span>
        <span><small>Level ${i + 1} · ${L.short}</small><br><b>${L.name}</b><br>${starHtml(levelStars(L))}</span>
      </a>`).join('')}
    </nav>
  </div></section>
  <section class="wrap home-low">
    <div class="panel" id="check"></div>
    <div class="panel">
      <h2>How the path works</h2>
      <ol class="journey">
        <li><b>Letters and sounds:</b> the names and sounds of A to Z.</li>
        <li><b>Blending:</b> join sounds to read short words like c-a-t.</li>
        <li><b>Simple words:</b> read 52 everyday words and learn their meaning, with bingo, word search and more.</li>
        <li><b>Sentences:</b> put words in order, fill gaps and match sentences to pictures.</li>
        <li><b>Paragraphs:</b> read short stories and answer questions about them.</li>
      </ol>
      <p>Earn up to three stars in each activity. Press any speaker button to hear the words.</p>
    </div>
  </section>`;
  placement($('#check'));
}

function placement(box) {
  const qs = [
    { q: 'Do you know the names of these letters?', sample: 'A  B  C  D  E', no: 'alphabet' },
    { q: 'Can you read this word without help?', sample: 'cat', no: 'blending' },
    { q: 'Do you know what these words mean?', sample: 'apple · chair · run', no: 'words' },
    { q: 'Can you read and understand this sentence?', sample: 'The bird is in the tree.', no: 'sentences' },
  ];
  let i = 0;
  const done = id => {
    store.rec = id; save();
    const k = LEVELS.findIndex(L => L.id === id), L = LEVELS[k];
    $$('.step').forEach((s, j) => s.classList.toggle('rec', j === k));
    box.innerHTML = `<h2>Start at level ${k + 1}</h2>
      <p class="check-q">We suggest <b>${L.name}</b>. It is marked on the path above.</p>
      <div class="row"><a class="btn main" href="#${id}">Start level ${k + 1}</a><button class="btn soft" id="redo">Ask me again</button></div>`;
    $('#redo', box).onclick = () => { i = 0; ask(); };
  };
  const ask = () => {
    const q = qs[i];
    box.innerHTML = `<h2>Not sure where to start?</h2>
      <p>Answer ${qs.length} quick questions and we will suggest a level.</p>
      <p class="check-q">${q.q}<span class="sample">${q.sample}</span></p>
      <div class="row"><button class="btn main" id="yes">Yes</button><button class="btn" id="no">Not yet</button><span class="count">Question ${i + 1} of ${qs.length}</span></div>`;
    $('#yes', box).onclick = () => { i++; i < qs.length ? ask() : done('reading'); };
    $('#no', box).onclick = () => done(q.no);
  };
  ask();
}

function level(L) {
  const i = LEVELS.indexOf(L), prev = LEVELS[i - 1], next = LEVELS[i + 1];
  app.innerHTML = `
  <section class="lv-band" style="--c:var(--l${i + 1})"><div class="wrap">
    <a class="crumb" href="#">← All levels</a>
    <div class="lv-head"><div class="glyph">${L.glyph}</div>
      <div><b>Level ${i + 1} · ${L.short}</b><h1>${L.name}</h1><p>${L.blurb}</p></div></div>
  </div></section>
  <section class="wrap">
    <div class="acts">${L.acts.map(a => `
      <a class="act" href="#${L.id}-${a.id}"><span class="kind">${a.kind}</span><h3>${a.name}</h3><p>${a.desc}</p>${starHtml(starsOf(`${L.id}-${a.id}`))}</a>`).join('')}
    </div>
    <div class="lv-nav">
      ${prev ? `<a class="btn soft" href="#${prev.id}">← Level ${i}: ${prev.name}</a>` : '<span></span>'}
      ${next ? `<a class="btn main" href="#${next.id}">Level ${i + 2}: ${next.name} →</a>` : ''}
    </div>
  </section>`;
}

function activity(L, A) {
  const i = LEVELS.indexOf(L), id = `${L.id}-${A.id}`;
  app.innerHTML = `
  <section class="act-band" style="--c:var(--l${i + 1})"><div class="wrap">
    <a class="crumb" href="#${L.id}">← Level ${i + 1}: ${L.name}</a>
    <h1>${A.name}</h1><p>${A.desc}</p>
  </div></section>
  <section class="wrap stage" id="stage"></section>`;
  const stage = $('#stage');
  const ctx = {
    stars: n => setStars(id, n),
    finish(score, total, msg) {
      clearTimers();
      const n = starsFor(score, total), title = n === 3 ? 'Excellent!' : n === 2 ? 'Well done!' : 'Good try!';
      setStars(id, n);
      tone(true);
      const nextA = L.acts[L.acts.indexOf(A) + 1], nextL = LEVELS[i + 1];
      const go = nextA ? `<a class="btn main" href="#${L.id}-${nextA.id}">Next: ${nextA.name}</a>`
        : nextL ? `<a class="btn main" href="#${nextL.id}">Go to level ${i + 2}</a>`
        : `<a class="btn main" href="#">All levels</a>`;
      stage.innerHTML = `<div class="result"><h2>${title}</h2>${starHtml(n)}
        <p>${msg || `You got ${score} of ${total} right the first time.`}</p>
        <div class="row"><button class="btn" id="again">Play again</button>${go}</div></div>`;
      say(title);
      $('#again').onclick = () => { stage.innerHTML = ''; A.run(stage, ctx); };
    },
  };
  A.run(stage, ctx);
}

/* ---------- shared game engines ---------- */
function feedback(stage, cls, text) {
  const f = $('#fb', stage);
  if (f) { f.className = `feedback ${cls}`; f.textContent = text; }
}
const progressHtml = (i, n, label = 'Question') =>
  `<div class="count">${label} ${i + 1} of ${n}</div><div class="progress"><span style="width:${(i / n) * 100}%"></span></div>`;

// Multiple choice. Each round: { prompt (html), options [text], answer, speak?, sayAfter?, after? }
function quiz(stage, ctx, rounds, cls = '') {
  let i = 0, score = 0;
  const show = () => {
    if (i >= rounds.length) return ctx.finish(score, rounds.length);
    const r = rounds[i];
    let first = true;
    stage.innerHTML = `${progressHtml(i, rounds.length)}
      <div class="prompt">${r.prompt}</div>
      <div class="opts ${cls}">${r.options.map((o, k) => `<button class="opt ${cls === 'letters' ? 'letter' : ''}" data-k="${k}">${esc(o)}</button>`).join('')}</div>
      <div class="feedback" id="fb"></div>`;
    if (r.speak) later(() => say(r.speak), 300);
    $$('.opt', stage).forEach(b => b.onclick = () => {
      if (r.options[+b.dataset.k] === r.answer) {
        if (first) score++;
        b.classList.add('right');
        $$('.opt', stage).forEach(x => { x.disabled = true; });
        tone(true);
        feedback(stage, 'good', rand(PRAISE));
        r.after?.(stage);
        if (r.sayAfter) say(r.sayAfter);
        i++;
        later(show, r.sayAfter ? 1900 : 1100);
      } else {
        first = false;
        b.classList.add('wrong', 'shake');
        b.disabled = true;
        tone(false);
        feedback(stage, 'bad', 'Not quite. Try again.');
      }
    });
  };
  show();
}

// Tap items into the right order. Each round: { prompt (html), items [in correct order], kind: letter|word|line, done (text to speak) }
function orderGame(stage, ctx, rounds, label) {
  let i = 0, score = 0;
  const show = () => {
    if (i >= rounds.length) return ctx.finish(score, rounds.length);
    const r = rounds[i], n = r.items.length;
    let pool = shuffle([...r.items.keys()]);
    while (n > 1 && pool.every((k, j) => r.items[k] === r.items[j])) pool = shuffle(pool);
    let ans = [], first = true, locked = false;
    const list = r.kind === 'line' ? 'list' : '';
    stage.innerHTML = `${progressHtml(i, rounds.length, label)}
      <div class="prompt">${r.prompt}</div>
      <div class="answer ${list}" id="ans" aria-label="Your answer"></div>
      <div class="pool ${list}" id="pool"></div>
      <div class="row" style="justify-content:center;margin-top:16px"><button class="btn soft" id="clr">Start again</button></div>
      <div class="feedback" id="fb"></div>`;
    const chip = (k, where) => `<button class="chip ${r.kind === 'letter' ? 'letter' : 'word'}" data-k="${k}" data-w="${where}">${esc(r.items[k])}</button>`;
    const draw = () => {
      $('#ans', stage).innerHTML = ans.length ? ans.map(k => chip(k, 'a')).join('') : '<span class="placeholder">Tap the pieces below in order</span>';
      $('#pool', stage).innerHTML = pool.map(k => chip(k, 'p')).join('');
    };
    const check = () => {
      const wrong = ans.map((k, j) => r.items[k] !== r.items[j]);
      if (!wrong.some(Boolean)) {
        locked = true;
        if (first) score++;
        $$('#ans .chip', stage).forEach(c => c.classList.add('right'));
        tone(true);
        feedback(stage, 'good', rand(PRAISE));
        say(r.done);
        i++;
        later(show, 1500 + r.done.length * 45);
      } else {
        first = false;
        tone(false);
        $$('#ans .chip', stage).forEach((c, j) => wrong[j] && c.classList.add('wrong', 'shake'));
        feedback(stage, 'bad', 'Some pieces are in the wrong place. Tap a red piece to move it back.');
      }
    };
    $('#ans', stage).onclick = $('#pool', stage).onclick = e => {
      const c = e.target.closest('.chip');
      if (!c || locked) return;
      const k = +c.dataset.k;
      if (c.dataset.w === 'p') { pool = pool.filter(x => x !== k); ans.push(k); if (r.kind === 'letter') say(r.items[k].length === 1 ? (SOUND[r.items[k]] || r.items[k]) : r.items[k]); }
      else { ans = ans.filter(x => x !== k); pool.push(k); }
      draw();
      feedback(stage, '', '');
      if (ans.length === n) check();
    };
    $('#clr', stage).onclick = () => { if (locked) return; pool = shuffle([...r.items.keys()]); ans = []; draw(); };
    draw();
  };
  show();
}

/* ---------- level 1: letters ---------- */
function alphabetBoard(stage, ctx) {
  const seen = new Set();
  stage.innerHTML = `<div class="abc-detail" id="det"></div>
    <div class="abc-grid">${D.letters.map((x, k) => `<button data-k="${k}" aria-label="Letter ${x.l}">${x.l.toUpperCase()}${x.l}</button>`).join('')}</div>`;
  const det = $('#det', stage);
  const marked = x => x.end
    ? `${esc(x.word.slice(0, -1))}<b>${x.l}</b>`
    : `<b>${esc(x.word[0])}</b>${esc(x.word.slice(1))}`;
  const show = (k, speak) => {
    const x = D.letters[k];
    seen.add(k);
    ctx.stars(seen.size >= 26 ? 3 : seen.size >= 13 ? 2 : 1);
    if (seen.size === 26 && speak) toast('You have met all 26 letters!');
    det.innerHTML = `
      <div style="text-align:center"><div class="big">${x.l.toUpperCase()}${x.l}</div></div>
      <div>
        <div class="pic" aria-hidden="true">${x.pic}</div>
        <div class="word">${marked(x)}</div>
        <p>${x.end ? `The letter <b>${x.l}</b> is usually at the end of a word, like in <b>${x.word}</b>.` : `<b>${x.word}</b> starts with the sound /${x.l}/.`}</p>
        <div class="row">
          <button class="speak" data-say="${letterName(x.l)}">Name</button>
          <button class="speak" data-say="${x.sound}|${x.sound}">Sound</button>
          <button class="speak" data-say="${x.word}">Word</button>
        </div>
        <div class="nav"><button class="btn soft" id="pv">← Back</button><span class="count">${seen.size} of 26 letters met</span><button class="btn" id="nx">Next →</button></div>
      </div>`;
    $$('.abc-grid button', stage).forEach((b, j) => { b.classList.toggle('on', j === k); b.classList.toggle('seen', seen.has(j)); });
    $('#pv', det).onclick = () => show((k + 25) % 26, true);
    $('#nx', det).onclick = () => show((k + 1) % 26, true);
    if (speak) say([letterName(x.l), x.sound, x.word]);
  };
  $$('.abc-grid button', stage).forEach(b => b.onclick = () => show(+b.dataset.k, true));
  show(0, false);
}

function letterOptions(target, n = 4, ok = () => true) {
  const others = shuffle(D.letters.filter(x => x.l !== target.l && x.sound !== target.sound && ok(x))).slice(0, n - 1);
  return shuffle([target, ...others]).map(x => x.l);
}

function soundQuiz(stage, ctx) {
  quiz(stage, ctx, pick(D.letters, 10).map(x => ({
    prompt: `<button class="speak round" data-say="${x.sound}|${x.sound}" aria-label="Play the sound again"></button>
      <h2>Which letter makes this sound?</h2>`,
    speak: [x.sound, x.sound],
    options: letterOptions(x),
    answer: x.l,
    sayAfter: `${x.sound}. ${x.word}`,
    after: s => $('.prompt', s).insertAdjacentHTML('beforeend', `<div class="pic">${x.pic}</div>`),
  })), 'letters');
}

function firstLetter(stage, ctx) {
  quiz(stage, ctx, pick(D.letters.filter(x => !x.end), 10).map(x => ({
    prompt: `<div class="pic" aria-hidden="true">${x.pic}</div>
      <button class="speak" data-say="${x.word}">Hear the word</button>
      <h2>Which letter does this word start with?</h2>`,
    speak: x.word,
    options: letterOptions(x, 4, y => !y.end),
    answer: x.l,
    sayAfter: `${x.word} starts with ${x.sound}`,
    after: s => $('h2', s).textContent = `${x.word} starts with ${x.l}`,
  })), 'letters');
}

function letterPairs(stage, ctx) {
  const cards = shuffle(pick(D.letters, 6).flatMap(x => [{ k: x.l, t: x.l.toUpperCase() }, { k: x.l, t: x.l }]));
  let open = [], moves = 0, done = 0;
  stage.innerHTML = `<p class="count" id="mv" style="text-align:center">Turns: 0 · Pairs found: 0 of 6</p>
    <div class="pairs">${cards.map((c, j) => `<button class="card" data-j="${j}" aria-label="Hidden card">${c.t}</button>`).join('')}</div>`;
  const btns = $$('.card', stage);
  btns.forEach(b => b.onclick = () => {
    const j = +b.dataset.j, c = cards[j];
    if (open.length === 2 || b.classList.contains('up') || b.classList.contains('done')) return;
    b.classList.add('up');
    b.setAttribute('aria-label', `Letter ${c.t}`);
    say(letterName(c.k));
    open.push(j);
    if (open.length < 2) return;
    moves++;
    const [a, z] = open;
    if (cards[a].k === cards[z].k) {
      done++;
      [a, z].forEach(x => btns[x].classList.add('done'));
      open = [];
      tone(true);
      if (done === 6) later(() => ctx.finish(Math.max(1, 6 - Math.floor((moves - 6) / 2)), 6, `You matched all 6 pairs in ${moves} turns.`), 900);
    } else {
      later(() => { [a, z].forEach(x => { btns[x].classList.remove('up'); btns[x].setAttribute('aria-label', 'Hidden card'); }); open = []; }, 1000);
    }
    $('#mv', stage).textContent = `Turns: ${moves} · Pairs found: ${done} of 6`;
  });
}

/* ---------- level 2: blending ---------- */
function blendLesson(stage, ctx) {
  const done = new Set();
  let k = 0;
  const show = () => {
    const x = D.cvc[k], ls = [...x.w];
    stage.innerHTML = `<div class="count">Word ${k + 1} of ${D.cvc.length}</div>
      <div class="prompt">
        <p><b>Tap each letter to hear its sound. Then press Blend it.</b></p>
        <div class="blend" id="bl">${ls.map((c, j) => `<button class="tile-l ${'aeiou'.includes(c) ? 'v' : ''}" data-j="${j}">${c}</button>`).join('')}</div>
        <div class="blend-pic hide" id="bp" aria-hidden="true">${x.pic}</div>
        <div class="row" style="justify-content:center"><button class="btn main" id="go">Blend it</button><button class="speak" data-say="${x.w}">Word</button></div>
      </div>
      <div class="nav"><button class="btn soft" id="pv" ${k ? '' : 'disabled'}>← Back</button><span class="count">${done.size} words blended</span><button class="btn" id="nx" ${k < D.cvc.length - 1 ? '' : 'disabled'}>Next →</button></div>`;
    const tiles = $$('.tile-l', stage);
    const lit = j => tiles.forEach((t, m) => t.classList.toggle('lit', m === j));
    tiles.forEach(t => t.onclick = () => { lit(+t.dataset.j); say(SOUND[ls[+t.dataset.j]]); });
    const reveal = () => {
      $('#bl', stage)?.classList.add('joined');
      $('#bp', stage)?.classList.remove('hide');
      tiles.forEach(t => t.classList.add('lit'));
    };
    $('#go', stage).onclick = () => {
      $('#bl', stage).classList.remove('joined');
      say([...ls.map(c => SOUND[c]), x.w], {
        rate: store.rate * 0.85,
        onstart: j => (j < 3 ? lit(j) : reveal()),
        onend: () => {
          reveal();
          done.add(k);
          ctx.stars(done.size >= 20 ? 3 : done.size >= 10 ? 2 : 1);
          const c = $$('.nav .count', stage)[0];
          if (c) c.textContent = `${done.size} words blended`;
        },
      });
    };
    $('#pv', stage).onclick = () => { k--; show(); };
    $('#nx', stage).onclick = () => { k++; show(); };
  };
  show();
}

const oneOff = (a, b) => a.length === b.length && [...a].filter((c, i) => c !== b[i]).length === 1;

function hearChoose(stage, ctx) {
  quiz(stage, ctx, pick(D.cvc, 10).map(x => {
    let near = shuffle(D.cvcReal.filter(w => oneOff(w, x.w)));
    if (near.length < 2) near = near.concat(shuffle(D.cvcReal.filter(w => w !== x.w && !near.includes(w))));
    return {
      prompt: `<button class="speak round" data-say="${x.w}" aria-label="Hear the word again"></button><h2>Which word do you hear?</h2>`,
      speak: x.w,
      options: shuffle([x.w, ...near.slice(0, 2)]),
      answer: x.w,
      sayAfter: x.w,
      after: s => $('.prompt', s).insertAdjacentHTML('beforeend', `<div class="pic">${x.pic}</div>`),
    };
  }));
}

function missingSound(stage, ctx) {
  quiz(stage, ctx, pick(D.cvc, 10).map(x => {
    const p = ri(3), ans = x.w[p], vowel = 'aeiou'.includes(ans);
    const set = (vowel ? 'aeiou' : 'bcdfghjklmnprstvwz').split('').filter(c => c !== ans && SOUND[c] !== SOUND[ans]);
    const shown = [...x.w].map((c, j) => (j === p ? '<u>_</u>' : c)).join('');
    return {
      prompt: `<div class="pic" aria-hidden="true">${x.pic}</div>
        <div class="slot-word">${shown}</div>
        <button class="speak" data-say="${x.w}">Hear the word</button>`,
      speak: x.w,
      options: shuffle([ans, ...pick(set, 3)]),
      answer: ans,
      sayAfter: [...x.w].map(c => SOUND[c]).concat(x.w),
      after: s => { $('.slot-word', s).textContent = x.w; },
    };
  }), 'letters');
}

/* ---------- level 3: words ---------- */
function flashcards(stage, ctx) {
  const cats = ['All', ...new Set(D.words.map(w => w.cat))];
  const seen = new Set();
  let cat = 'All', k = 0;
  const list = () => (cat === 'All' ? D.words : D.words.filter(w => w.cat === cat));
  const show = speak => {
    const ws = list(), w = ws[k];
    seen.add(w.w);
    ctx.stars(seen.size >= 40 ? 3 : seen.size >= 20 ? 2 : 1);
    stage.innerHTML = `<div class="chips">${cats.map(c => `<button class="chip ${c === cat ? 'on' : ''}" data-c="${c}">${c}</button>`).join('')}</div>
      <div class="flash">
        <div class="pic" aria-hidden="true">${w.pic}</div>
        <div>
          <div class="count">${w.cat}</div>
          <div class="big">${esc(w.w)}</div>
          <p class="mean"><b>Meaning:</b> ${esc(w.mean)}</p>
          <p class="ex">"${esc(w.ex)}"</p>
          <div class="row"><button class="speak" data-say="${esc(w.w)}">Word</button><button class="speak" data-say="${esc(w.ex)}">Sentence</button></div>
        </div>
      </div>
      <div class="nav"><button class="btn soft" id="pv">← Back</button><span class="count">Card ${k + 1} of ${ws.length} · ${seen.size} words seen</span><button class="btn" id="nx">Next →</button></div>`;
    $$('.chip', stage).forEach(b => b.onclick = () => { cat = b.dataset.c; k = 0; show(true); });
    $('#pv', stage).onclick = () => { k = (k + ws.length - 1) % ws.length; show(true); };
    $('#nx', stage).onclick = () => { k = (k + 1) % ws.length; show(true); };
    if (speak) say([w.w, w.ex]);
  };
  show(false);
}

function pictureMatch(stage, ctx) {
  const ROUNDS = 3, PER = 4;
  let round = 0, score = 0;
  const show = () => {
    if (round === ROUNDS) return ctx.finish(score, ROUNDS * PER);
    const set = pick(D.words, PER), missed = new Set();
    let sel = null, matched = 0;
    stage.innerHTML = `${progressHtml(round, ROUNDS, 'Round')}
      <p style="text-align:center"><b>Tap a picture, then tap its word.</b></p>
      <div class="match">
        <div class="col">${shuffle(set).map(w => `<button class="opt pic-o" data-side="p" data-w="${w.w}" aria-label="Picture">${w.pic}</button>`).join('')}</div>
        <div class="col">${shuffle(set).map(w => `<button class="opt" data-side="w" data-w="${w.w}">${w.w}</button>`).join('')}</div>
      </div>
      <div class="feedback" id="fb"></div>`;
    $$('.opt', stage).forEach(b => b.onclick = () => {
      if (b.disabled) return;
      if (b.dataset.side === 'w') say(b.dataset.w);
      if (!sel || sel.dataset.side === b.dataset.side) {
        sel?.classList.remove('sel');
        sel = b; b.classList.add('sel');
        return;
      }
      const a = sel; sel = null; a.classList.remove('sel');
      if (a.dataset.w === b.dataset.w) {
        [a, b].forEach(x => { x.classList.add('right'); x.disabled = true; });
        if (!missed.has(a.dataset.w)) score++;
        matched++;
        tone(true);
        feedback(stage, 'good', rand(PRAISE));
        if (matched === PER) { round++; later(show, 1100); }
      } else {
        missed.add(a.dataset.w); missed.add(b.dataset.w);
        [a, b].forEach(x => { x.classList.remove('shake'); void x.offsetWidth; x.classList.add('shake'); });
        tone(false);
        feedback(stage, 'bad', 'Those do not match. Try again.');
      }
    });
  };
  show();
}

const plainWords = (min, max) => D.words.filter(w => new RegExp(`^[a-z]{${min},${max}}$`).test(w.w));

function bingo(stage, ctx) {
  const pool = plainWords(2, 7);
  const card = pick(pool, 16);
  const calls = shuffle([...card, ...pick(pool.filter(w => !card.includes(w)), 6)]);
  const marked = new Set();
  let c = -1, misses = 0, over = false;
  stage.innerHTML = `<div class="bingo-top">
      <button class="speak round" id="again" aria-label="Hear the word again"></button>
      <div><b>Listen, then tap the word on your card.</b><br><span class="count" id="ci"></span></div>
      <div class="bingo-hint" id="hint" aria-live="polite"></div>
    </div>
    <div class="row" style="justify-content:center;margin-bottom:16px">
      <button class="btn soft" id="hintb">Show picture</button>
      <button class="btn" id="notb">Not on my card</button>
    </div>
    <div class="bingo">${card.map((w, k) => `<button class="tile" data-k="${k}">${w.w}</button>`).join('')}</div>
    <div class="feedback" id="fb"></div>`;
  const tiles = $$('.tile', stage);
  const lines = [];
  for (let r = 0; r < 4; r++) lines.push([0, 1, 2, 3].map(x => r * 4 + x), [0, 1, 2, 3].map(x => x * 4 + r));
  lines.push([0, 5, 10, 15], [3, 6, 9, 12]);
  const next = () => {
    c++;
    $('#hint', stage).textContent = '';
    $('#ci', stage).textContent = `Word ${c + 1} called`;
    later(() => say(calls[c].w), 400);
  };
  const win = line => {
    over = true;
    line.forEach(k => tiles[k].classList.add('win'));
    feedback(stage, 'good', 'BINGO!');
    say('Bingo!');
    later(() => ctx.finish(Math.max(0, 10 - misses), 10, `Bingo! You made ${misses} ${misses === 1 ? 'mistake' : 'mistakes'}.`), 1800);
  };
  tiles.forEach((t, k) => t.onclick = () => {
    if (over || marked.has(k)) return;
    if (card[k] === calls[c]) {
      marked.add(k);
      t.classList.add('marked');
      tone(true);
      feedback(stage, 'good', rand(PRAISE));
      const line = lines.find(l => l.every(x => marked.has(x)));
      line ? win(line) : next();
    } else {
      misses++;
      t.classList.remove('shake'); void t.offsetWidth; t.classList.add('shake');
      tone(false);
      feedback(stage, 'bad', 'That is a different word. Listen again.');
      say(calls[c].w);
    }
  });
  $('#again', stage).onclick = () => !over && say(calls[c].w);
  $('#hintb', stage).onclick = () => { if (!over) $('#hint', stage).textContent = calls[c].pic; };
  $('#notb', stage).onclick = () => {
    if (over) return;
    if (card.includes(calls[c])) {
      misses++; tone(false);
      feedback(stage, 'bad', 'It is on your card. Look again!');
    } else {
      tone(true);
      feedback(stage, 'good', `Right, "${calls[c].w}" is not on your card.`);
      next();
    }
  };
  next();
}

function wordSearch(stage, ctx) {
  const N = 8, COUNT = 6, pool = plainWords(3, 7);
  let grid, chosen;
  for (let attempt = 0; attempt < 60 && !chosen; attempt++) {
    grid = Array(N * N).fill('');
    const got = [];
    for (const w of shuffle(pool)) {
      if (got.length === COUNT) break;
      for (let t = 0; t < 40; t++) {
        const down = Math.random() < 0.5, len = w.w.length;
        const r = ri(down ? N - len + 1 : N), c = ri(down ? N : N - len + 1);
        const cells = [...w.w].map((_, j) => (down ? (r + j) * N + c : r * N + c + j));
        if (cells.every((x, j) => !grid[x] || grid[x] === w.w[j])) {
          cells.forEach((x, j) => { grid[x] = w.w[j]; });
          got.push({ ...w, cells, found: false });
          break;
        }
      }
    }
    if (got.length === COUNT) chosen = got;
  }
  const abc = 'abcdefghijklmnoprstuwy';
  grid = grid.map(x => x || abc[ri(abc.length)]);
  let start = null, dragging = false, wrong = 0;
  stage.innerHTML = `<div class="ws">
      <div><p><b>Tap the first letter and then the last letter of a word, or drag across it.</b></p>
        <div class="grid" style="grid-template-columns:repeat(${N},minmax(0,1fr))">${grid.map((l, k) => `<button class="cell" data-k="${k}">${l}</button>`).join('')}</div></div>
      <div><h3 style="margin-bottom:10px">Find these words</h3>
        <ul class="ws-list">${chosen.map(w => `<li data-w="${w.w}"><span aria-hidden="true">${w.pic}</span>${w.w}</li>`).join('')}</ul></div>
    </div>
    <div class="feedback" id="fb"></div>`;
  const cells = $$('.cell', stage);
  const line = (a, b) => {
    const [ra, ca, rb, cb] = [Math.floor(a / N), a % N, Math.floor(b / N), b % N];
    if (ra !== rb && ca !== cb) return null;
    const step = ra === rb ? Math.sign(b - a) : Math.sign(b - a) * N, out = [];
    for (let x = a; ; x += step) { out.push(x); if (x === b) break; }
    return out;
  };
  const tryPick = (a, b) => {
    cells[a].classList.remove('start');
    start = null;
    const path = line(a, b);
    const key = path && path.join();
    const hit = path && chosen.find(w => !w.found && (w.cells.join() === key || [...w.cells].reverse().join() === key));
    if (hit) {
      hit.found = true;
      hit.cells.forEach(x => cells[x].classList.add('found'));
      $(`.ws-list li[data-w="${hit.w}"]`, stage).classList.add('found');
      tone(true);
      say(hit.w);
      feedback(stage, 'good', `You found "${hit.w}"!`);
      if (chosen.every(w => w.found)) later(() => ctx.finish(Math.max(1, COUNT - Math.floor(wrong / 2)), COUNT, `You found all ${COUNT} words.`), 1400);
    } else {
      wrong++;
      tone(false);
      feedback(stage, 'bad', 'That is not one of the words. Try again.');
    }
  };
  cells.forEach(c => c.addEventListener('pointerdown', e => {
    e.preventDefault();
    const k = +c.dataset.k;
    if (start === null) { start = k; dragging = true; c.classList.add('start'); return; }
    if (start === k) { c.classList.remove('start'); start = null; return; }
    tryPick(start, k);
  }));
  stage.addEventListener('pointerup', e => {
    if (!dragging) return;
    dragging = false;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.cell');
    if (el && start !== null && +el.dataset.k !== start) tryPick(start, +el.dataset.k);
  });
}

function unscramble(stage, ctx) {
  orderGame(stage, ctx, pick(plainWords(3, 6), 8).map(w => ({
    prompt: `<div class="pic" aria-hidden="true">${w.pic}</div><button class="speak" data-say="${w.w}">Hear the word</button>`,
    items: [...w.w],
    kind: 'letter',
    done: w.w,
  })), 'Word');
}

/* ---------- level 4: sentences ---------- */
const ROLE = { who: 'Who', does: 'Does what', what: 'What', where: 'Where', when: 'When' };

function partsLesson(stage, ctx) {
  const built = new Set(), pickd = {};
  const B = D.builder;
  stage.innerHTML = `<div class="two">
    <div>
      <h2>A sentence has parts</h2>
      <p>A sentence starts with a <b>capital letter</b> and ends with a <b>full stop (.)</b>. It tells us <b>who</b> and <b>what they do</b>. Many sentences also say <b>what</b>, <b>where</b> or <b>when</b>.</p>
      <div class="legend">${Object.entries(ROLE).map(([k, v]) => `<span class="part p-${k}">${v}</span>`).join('')}</div>
      <div class="parts">${D.parts.map(s => `<div class="sent">
          ${s.map(([t, r]) => `<span class="part p-${r}"><small>${ROLE[r]}</small>${esc(t)}</span>`).join('')}
          <button class="speak" data-say="${esc(s.map(p => p[0]).join(' '))}" aria-label="Hear the sentence"></button>
        </div>`).join('')}</div>
    </div>
    <div class="panel">
      <h2>Build your own</h2>
      <p>Choose one word from each group to make a sentence. Make three different sentences.</p>
      <div class="builder">${['who', 'does', 'what'].map(g => `<div class="col"><b>${ROLE[g]}</b>
        ${B[g].map(w => `<button class="chip" data-g="${g}" data-v="${esc(w)}">${esc(w)}</button>`).join('')}</div>`).join('')}</div>
      <div class="built" id="built" aria-live="polite"></div>
      <p class="count" id="bc" style="text-align:center">0 of 3 sentences made</p>
    </div>
  </div>`;
  $$('.builder .chip', stage).forEach(b => b.onclick = () => {
    const g = b.dataset.g;
    pickd[g] = b.dataset.v;
    $$(`.builder .chip[data-g="${g}"]`, stage).forEach(x => x.classList.toggle('on', x === b));
    const out = ['who', 'does', 'what'].map(x => pickd[x]);
    $('#built', stage).textContent = out.map(x => x || '…').join(' ') + (out.every(Boolean) ? '.' : '');
    if (!out.every(Boolean)) return;
    const s = `${out.join(' ')}.`;
    say(s);
    built.add(s);
    ctx.stars(Math.min(3, built.size));
    $('#bc', stage).textContent = built.size >= 3 ? `${built.size} sentences made. Great work!` : `${built.size} of 3 sentences made`;
  });
}

function jumbled(stage, ctx) {
  orderGame(stage, ctx, pick(D.sentences, 8).map(x => ({
    prompt: `<div class="pic" aria-hidden="true">${x.pic}</div>
      <p><b>Put the words in order to make a sentence.</b></p>
      <button class="speak" data-say="${esc(x.s)}">Listen for help</button>`,
    items: x.s.split(' '),
    kind: 'word',
    done: x.s,
  })), 'Sentence');
}

function fillBlank(stage, ctx) {
  quiz(stage, ctx, pick(D.blanks, 10).map(x => ({
    prompt: `<div class="pic" aria-hidden="true">${x.pic}</div>
      <h2 id="gap">${esc(x.s).replace('___', '<u>______</u>')}</h2>`,
    options: shuffle(x.o),
    answer: x.a,
    sayAfter: x.s.replace('___', x.a),
    after: s => { $('#gap', s).innerHTML = esc(x.s).replace('___', `<u>${esc(x.a)}</u>`); },
  })));
}

function picSentence(stage, ctx) {
  quiz(stage, ctx, pick(D.sentences, 8).map(x => ({
    prompt: `<div class="pic" aria-hidden="true">${x.pic}</div><h2>Which sentence matches the picture?</h2>`,
    options: shuffle([x.s, ...pick(D.sentences.filter(y => y !== x), 2).map(y => y.s)]),
    answer: x.s,
    sayAfter: x.s,
  })), 'wide');
}

/* ---------- level 5: reading ---------- */
const splitSentences = t => t.match(/[^.!?]+[.!?]+["”]?\s*/g) || [t];

function stories(stage, ctx) {
  const rate = () => {
    const good = D.stories.filter((_, k) => starsOf(`story${k}`) >= 2).length;
    if (good) ctx.stars(good >= D.stories.length ? 3 : good >= 4 ? 2 : 1);
  };
  const list = () => {
    synth?.cancel();
    stage.innerHTML = `<p>Choose a story. They get a little longer and harder as you go.</p>
      <div class="stories">${D.stories.map((s, k) => `<button class="story-card" data-k="${k}">
        <span class="pic" aria-hidden="true">${s.pic}</span><b>${esc(s.title)}</b>
        <span>${splitSentences(s.text).length} sentences · ${s.qs.length} questions</span>${starHtml(starsOf(`story${k}`))}
      </button>`).join('')}</div>`;
    $$('.story-card', stage).forEach(b => b.onclick = () => read(+b.dataset.k));
  };
  const read = k => {
    const s = D.stories[k], keys = new Set(s.words.map(w => w[0]));
    const sents = splitSentences(s.text);
    const qs = s.qs.map(q => ({ ...q, opts: shuffle(q.o), first: true, done: false }));
    let score = 0;
    stage.innerHTML = `<div class="row" style="margin-bottom:16px"><button class="btn soft" id="back">← All stories</button></div>
      <div class="two">
        <div>
          <h2 style="margin-bottom:12px"><span aria-hidden="true">${s.pic}</span> ${esc(s.title)}</h2>
          <div class="row" style="margin-bottom:12px"><button class="speak" id="readall">Read to me</button><button class="btn soft" id="stop">Stop</button></div>
          <div class="passage">${sents.map((t, i) => `<span class="s" data-i="${i}">${t.split(/(\s+)/).map(p => {
            const clean = p.toLowerCase().replace(/[^a-z']/g, '');
            return clean ? `<span class="w ${keys.has(clean) ? 'key' : ''}" data-say="${clean}">${esc(p)}</span>` : p;
          }).join('')}</span>`).join('')}</div>
          <h3 style="margin-top:18px">New words</h3>
          <ul class="gloss">${s.words.map(([w, m]) => `<li><b>${esc(w)}</b>: ${esc(m)}</li>`).join('')}</ul>
          <p class="count">Tap any word in the story to hear it. Underlined words are in the list.</p>
        </div>
        <div>
          <h2 style="margin-bottom:12px">Questions</h2>
          <div class="qs">${qs.map((q, i) => `<div class="q" data-i="${i}"><b>${i + 1}. ${esc(q.q)}</b>
            <div class="opts">${q.opts.map((o, j) => `<button class="opt" data-j="${j}">${esc(o)}</button>`).join('')}</div></div>`).join('')}</div>
          <div id="res"></div>
        </div>
      </div>`;
    const sEls = $$('.s', stage);
    $('#back', stage).onclick = list;
    $('#stop', stage).onclick = () => { synth?.cancel(); sEls.forEach(x => x.classList.remove('now')); };
    $('#readall', stage).onclick = () => say(sents, {
      onstart: i => sEls.forEach((x, j) => x.classList.toggle('now', i === j)),
      onend: () => sEls.forEach(x => x.classList.remove('now')),
    });
    $$('.q', stage).forEach(box => {
      const q = qs[+box.dataset.i];
      $$('.opt', box).forEach(b => b.onclick = () => {
        if (q.done) return;
        if (q.opts[+b.dataset.j] === q.o[0]) {
          q.done = true;
          if (q.first) score++;
          b.classList.add('right');
          $$('.opt', box).forEach(x => { x.disabled = true; });
          tone(true);
          if (qs.every(x => x.done)) finishStory();
        } else {
          q.first = false;
          b.classList.add('wrong', 'shake');
          b.disabled = true;
          tone(false);
        }
      });
    });
    const finishStory = () => {
      const n = starsFor(score, qs.length), next = D.stories[k + 1];
      setStars(`story${k}`, n);
      rate();
      $('#res', stage).innerHTML = `<div class="result"><h2>${n === 3 ? 'Excellent reading!' : n === 2 ? 'Well done!' : 'Good try!'}</h2>${starHtml(n)}
        <p>You answered ${score} of ${qs.length} questions right the first time.</p>
        <div class="row"><button class="btn" id="re">Read again</button>${next ? `<button class="btn main" id="nxs">Next story: ${esc(next.title)}</button>` : '<button class="btn main" id="all">All stories</button>'}</div></div>`;
      $('#re', stage).onclick = () => read(k);
      $('#nxs', stage)?.addEventListener('click', () => { read(k + 1); window.scrollTo(0, 0); });
      $('#all', stage)?.addEventListener('click', list);
    };
  };
  list();
}

function storyOrder(stage, ctx) {
  orderGame(stage, ctx, shuffle(D.sequences).map(x => ({
    prompt: `<div class="pic" aria-hidden="true">${x.pic}</div><h2>${esc(x.title)}</h2><p><b>Tap the sentences in the order they happen.</b></p>`,
    items: x.s,
    kind: 'line',
    done: x.s.join(' '),
  })), 'Story');
}

/* ---------- start ---------- */
const rateSel = document.getElementById('rate');
const near = [...rateSel.options].reduce((a, o) => (Math.abs(o.value - store.rate) < Math.abs(a.value - store.rate) ? o : a));
rateSel.value = near.value;
rateSel.addEventListener('change', () => { store.rate = +rateSel.value; save(); say('This is how fast I will speak.'); });
addEventListener('hashchange', route);
route();
})();
