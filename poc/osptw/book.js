// 把護照的每一頁裝訂成一本書：電腦一次看兩頁，手機一次看一頁。
// 可以拖曳、點左右半邊、按箭頭按鈕或鍵盤左右鍵翻頁。
(() => {
  document.documentElement.classList.add('js');
  const $ = (s, el = document) => el.querySelector(s);
  const book = $('#book'), source = $('#source'), where = $('#where');
  const [cover, endpaper, idPage, backCover] = ['.front-cover', '.endpaper', '.page-id', '.back-cover'].map(s => $(s, source));
  const stamps = [...source.querySelectorAll('.stamp')];
  const narrow = matchMedia('(max-width:720px)');
  const PER_PAGE = 4, TILT = [-3, 2, -1, 3];
  let leaves = [], pages = [], turned = 0, busy = false, filter = '', community = '', newestFirst = false, single = false;
  const inCommunity = el => !community || el.dataset.community === community;
  const matches = el => inCommunity(el) && (!filter || el.dataset.cat.split(' ').includes(filter));

  // 護照分兩區：專案（波浪邊，像簽證）在前，活動（圓角方框，像入境章）在後
  const SECTIONS = [
    {name: '專案', head: () => 'PROJECTS · 專案', has: s => s.classList.contains('project')},
    {name: '活動', head: years => `EVENTS · 活動 ${years}`, has: s => !s.classList.contains('project')},
  ];

  function stampPage(items, no, section) {
    const page = document.createElement('article');
    page.className = 'page page-visa';
    const years = [...new Set(items.map(s => s.dataset.year).filter(Boolean))];
    const label = years.length ? (years.length > 1 ? `${years[0]}–${years.at(-1)}` : years[0]) : '';
    page.dataset.label = !section ? '印章' : section.name === '活動' ? `活動 ${label}`.trim() : section.name;
    const head = document.createElement('div');
    head.className = 'page-head';
    head.append(Object.assign(document.createElement('span'), {textContent: section ? section.head(label) : 'STAMPS · 印章'}),
                Object.assign(document.createElement('span'), {textContent: no}));
    const grid = document.createElement('div');
    grid.className = 'stamps';
    items.forEach((s, i) => { s.style.setProperty('--rot', TILT[i] + 'deg'); grid.append(s); });
    if (!items.length) grid.append(Object.assign(document.createElement('p'), {className: 'empty', textContent: '還沒有公開的印章'}));
    page.append(head, grid);
    return page;
  }

  function blankPage() {
    const p = document.createElement('article');
    p.className = 'page';
    p.dataset.label = '空白頁';
    return p;
  }

  function build(goTo) {
    single = narrow.matches;
    const shown = stamps.filter(matches);
    pages = [cover, endpaper, idPage];
    let no = 0;
    for (const section of SECTIONS) {
      const items = shown.filter(section.has);
      for (let i = 0; i < items.length; i += PER_PAGE) pages.push(stampPage(items.slice(i, i + PER_PAGE), ++no, section));
    }
    if (!no) pages.push(stampPage([], 1));
    if (!single && pages.length % 2 === 0) pages.push(blankPage());
    pages.push(backCover);

    book.replaceChildren();
    book.classList.toggle('single', single);
    leaves = [];
    for (let i = 0; i < pages.length; i += single ? 1 : 2) {
      const leaf = document.createElement('div');
      leaf.className = 'leaf';
      const front = document.createElement('div'), back = document.createElement('div');
      front.className = 'face front';
      back.className = 'face back';
      front.append(pages[i]);
      back.append(single ? blankPage() : pages[i + 1]);
      leaf.append(front, back);
      book.append(leaf);
      leaves.push(leaf);
    }
    const target = goTo === undefined ? 0 : single ? goTo : Math.ceil(goTo / 2);
    turned = Math.min(target, last());
    size();
    settle();
  }

  const last = () => single ? leaves.length - 1 : leaves.length;

  function size() {
    const room = innerHeight - (book.getBoundingClientRect().top + scrollY) - 76;
    const width = document.documentElement.clientWidth;
    let h = Math.max(single ? 610 : 540, Math.min(room, 680));
    let w = single ? Math.min(width - 28, h * .72) : Math.min(h * .74, (width - 48) / 2);
    book.style.setProperty('--pw', Math.round(w) + 'px');
    book.style.setProperty('--ph', Math.round(h) + 'px');
  }

  // 正在翻的那一頁稍微浮起來，才不會和下面的頁互相穿過
  const setAngle = (leaf, deg, lift = 2) => { leaf.style.transform = `translateZ(${lift}px) rotateY(${deg}deg)`; };

  // 翻頁停下來之後：排好上下順序，藏起看不到的頁
  function settle() {
    leaves.forEach((leaf, i) => {
      const done = i < turned;
      setAngle(leaf, done ? -180 : 0, 0);
      leaf.style.zIndex = done ? i + 1 : leaves.length - i;
      leaf.classList.toggle('far', single ? i !== turned : i < turned - 1 || i > turned);
      leaf.children[0].inert = i !== turned;
      leaf.children[1].inert = single || i !== turned - 1;
    });
    place();
    const n = single ? [turned] : [turned * 2 - 1, turned * 2].filter(i => i >= 0 && i < pages.length);
    where.textContent = n.map(i => pages[i].dataset.label).filter((l, i, a) => a.indexOf(l) === i).join('｜');
    $('[data-dir="-1"]').disabled = turned === 0;
    $('[data-dir="1"]').disabled = turned >= last();
  }

  // 合上時把書移到畫面正中間
  function place() {
    const shift = single ? 0 : turned === 0 ? -25 : turned === leaves.length ? 25 : 0;
    book.style.transform = `translateX(${shift}%)`;
  }

  function reveal(i) {
    leaves[i].style.zIndex = leaves.length + 5;
    for (const k of [i - 1, i, i + 1]) leaves[k]?.classList.remove('far');
  }

  function finish(i, forward) {
    busy = true;
    leaves[i].classList.remove('drag');
    leaves[i].getBoundingClientRect();
    setAngle(leaves[i], forward ? -180 : 0);
    turned = forward ? i + 1 : i;
    place();
    const wait = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 620;
    setTimeout(() => { busy = false; settle(); }, wait);
  }

  function turn(dir) {
    if (busy) return;
    const i = dir > 0 ? turned : turned - 1;
    if (i < 0 || (dir > 0 && turned >= last())) return;
    reveal(i);
    finish(i, dir > 0);
  }

  // 手指或滑鼠拖曳：書頁跟著手走
  let drag = null;
  book.addEventListener('pointerdown', e => {
    if (busy || e.button || e.target.closest('a')) return;
    drag = {id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, leaf: null};
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (drag.leaf === null) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
      drag.forward = dx < 0;
      const i = drag.forward ? turned : turned - 1;
      if (i < 0 || (drag.forward && turned >= last())) { drag = null; return; }
      drag.leaf = i;
      reveal(i);
      leaves[i].classList.add('drag');
    }
    const span = book.clientWidth * (single ? .9 : .8);
    drag.p = Math.max(0, Math.min(1, (drag.forward ? -dx : dx) / span));
    setAngle(leaves[drag.leaf], drag.forward ? -180 * drag.p : -180 + 180 * drag.p);
  });
  addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (d.leaf !== null) {
      const quick = e.timeStamp - d.t < 300 && d.p > .06;
      finish(d.leaf, d.p > .3 || quick ? d.forward : !d.forward);
    } else if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) {
      const box = book.getBoundingClientRect();
      const closed = turned === 0;
      turn(closed || e.clientX > box.left + box.width / 2 ? 1 : -1);
    }
  });
  addEventListener('pointercancel', () => {
    if (drag && drag.leaf !== null) finish(drag.leaf, !drag.forward);
    drag = null;
  });
  book.addEventListener('dragstart', e => e.preventDefault());

  addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,select') || document.body.classList.contains('as-list')) return;
    if (e.key === 'ArrowRight') turn(1);
    if (e.key === 'ArrowLeft') turn(-1);
  });
  document.querySelectorAll('.book-nav button').forEach(b => b.addEventListener('click', () => turn(Number(b.dataset.dir))));
  // 列表模式：和護照共用篩選；網址加上 #list 可以直接分享列表
  const list = $('#list-view');
  function filterList() {
    list.querySelectorAll('li').forEach(li => { li.hidden = !matches(li); });
    list.querySelectorAll('section').forEach(sec => {
      const n = sec.querySelectorAll('li:not([hidden])').length;
      sec.hidden = !n;
      $('small', sec).textContent = `${n} 枚`;
    });
  }
  function show(view) {
    document.body.classList.toggle('as-list', view === 'list');
    document.querySelectorAll('.views button').forEach(x => x.setAttribute('aria-pressed', x.dataset.view === view));
    if (view !== 'list') size();
  }
  document.querySelectorAll('.views button').forEach(b => b.addEventListener('click', () => {
    history.replaceState(null, '', b.dataset.view === 'list' ? '#list' : location.pathname);
    show(b.dataset.view);
  }));

  // 類型按鈕上的數字，跟著目前選的社群變
  const typeButtons = [...document.querySelectorAll('.filters button')];
  function apply() {
    typeButtons.forEach(b => {
      const n = stamps.filter(s => inCommunity(s) && (!b.dataset.filter || s.dataset.cat.split(' ').includes(b.dataset.filter))).length;
      $('.n', b).textContent = n;
      b.disabled = !n;
      if (!n && filter === b.dataset.filter) filter = '';
    });
    typeButtons.forEach(b => b.setAttribute('aria-pressed', b.dataset.filter === filter));
    filterList();
    build(3);  // 直接翻到第一頁印章
  }
  typeButtons.forEach(b => b.addEventListener('click', () => { if (!busy) { filter = b.dataset.filter; apply(); } }));

  const pickCommunity = $('#community'), pickOrder = $('#order');
  pickCommunity?.addEventListener('change', () => { community = pickCommunity.value; apply(); });
  pickOrder?.addEventListener('change', () => {
    if ((pickOrder.value === 'desc') === newestFirst) return;
    newestFirst = !newestFirst;
    stamps.reverse();
    const sections = [...list.querySelectorAll('section')];
    sections.forEach(sec => $('ul', sec).append(...[...$('ul', sec).children].reverse()));
    list.append(...sections.reverse());
    apply();
  });
  // 瀏覽器重新整理時可能記住上次的選項，統一回到預設
  if (pickCommunity) pickCommunity.value = '';
  if (pickOrder) pickOrder.value = 'asc';

  narrow.addEventListener('change', () => build(single ? turned : turned * 2 - 1 < 0 ? 0 : turned * 2 - 1));
  addEventListener('resize', size);
  build();
  filterList();
  show(location.hash === '#list' ? 'list' : 'book');
})();
