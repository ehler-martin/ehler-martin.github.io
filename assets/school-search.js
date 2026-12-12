(() => {
  'use strict';
  const panel = document.getElementById('search-example');
  const math = document.getElementById('search-math');
  function reveal() {
    if (location.hash === '#search-example' || location.hash === '#search-math') {
      panel.open = true;
      math.open = location.hash === '#search-math';
    }
  }
  window.addEventListener('hashchange', reveal);
  reveal();

  const root = document.getElementById('school-search-lab');
  const find = selector => root.querySelector(selector);
  const all = selector => Array.from(root.querySelectorAll(selector));
  const graph = find('.ss-map svg');
  const nodes = all('.ss-node');
  const links = all('[data-link]');
  const terms = all('[data-query]');
  const input = find('input[type="search"]');
  const prompt = find('.ss-prompt');
  const list = find('.ss-list');
  const empty = find('.ss-empty');
  const live = find('.ss-sr');
  const pages = [
    ['School news', 'Try chess and theater at our open day.'],
    ['Club guide', 'Find meeting times for chess and theater.'],
    ['Chess club', 'Play chess on Fridays and enter the spring tournament.'],
    ['Theater club', 'Join our theater workshop and rehearse a new play.']
  ];

  function ranks(extra) {
    // Each row lists the destinations of one page, in the order given above.
    const targets = [[1, ...extra], [0, 2, 3], [1], [1]];
    const alpha = 0.85;
    let x = pages.map(() => 1 / pages.length);
    for (let k = 0; k < 250; k++) {
      // Multiply by G transpose, starting with the uniform jump contribution.
      const next = pages.map(() => (1 - alpha) / pages.length);
      targets.forEach((out, i) => {
        for (const j of out) next[j] += alpha * x[i] / out.length;
      });
      const error = next.reduce((sum, value, i) => sum + Math.abs(value - x[i]), 0);
      x = next;
      if (error < 1e-13) break;
    }
    return x;
  }

  function question(words, extra) {
    const term = words.size === 1 ? [...words][0] : '';
    if (term === 'club') {
      return 'All three pages mention “club” once. Can you make the two clubs tie for second place in two different ways?';
    }
    if (term === 'chess' || term === 'theater') {
      const match = term === 'chess' ? 2 : 3;
      const other = match === 2 ? 3 : 2;
      if (!extra.includes(match)) {
        return 'Which page will come first if you add a link from School news to ' + pages[match][0] + '?';
      }
      if (!extra.includes(other)) {
        return 'Keep that link. Could adding a link to ' + pages[other][0] + ' change the top result for “' + term + '”?';
      }
      return 'School news now has three outgoing links. What happens if you remove the link to ' + pages[other][0] + '?';
    }
    return 'Try a word from a title or description. Which numbers change when you edit the search words and keep the links fixed?';
  }

  function element(tag, cls, parent) {
    const el = document.createElement(tag);
    el.className = cls;
    parent.appendChild(el);
    return el;
  }

  const entries = pages.map(([title, copy], i) => {
    const el = element('li', 'ss-result', list);
    const rank = element('span', 'ss-rank', el);
    const content = element('div', 'ss-content', el);
    const heading = element('div', 'ss-result-head', content);
    const headingText = element('span', 'ss-title', heading);
    const total = element('span', 'ss-total', heading);
    const snippet = element('div', 'ss-result-copy', content);
    const calc = element('div', 'ss-calc', content);
    const track = element('div', 'ss-track', content);
    track.setAttribute('aria-hidden', 'true');
    const fill = element('div', 'ss-fill', track);
    return {el, i, rank, headingText, total, snippet, calc, fill, title, copy};
  });

  function highlight(text, target, words) {
    target.replaceChildren();
    let hits = 0;
    for (const token of text.split(/([a-z0-9]+)/i)) {
      if (words.has(token.toLowerCase())) {
        const mark = document.createElement('mark');
        mark.textContent = token;
        target.appendChild(mark);
        hits++;
      } else if (token) {
        target.appendChild(document.createTextNode(token));
      }
    }
    return hits;
  }

  function refresh() {
    const extra = links.filter(c => c.checked).map(c => Number(c.dataset.link));
    const pr = ranks(extra);
    const words = new Set(input.value.toLowerCase().match(/[a-z0-9]+/g) || []);
    prompt.textContent = question(words, extra);
    terms.forEach(button => {
      button.setAttribute('aria-pressed', String(words.size === 1 && words.has(button.dataset.query)));
    });
    nodes.forEach((node, i) => {
      node.querySelector('span').textContent = pr[i].toFixed(4);
      node.dataset.extra = String(extra.includes(i));
    });
    links.forEach(box => {
      const arrow = document.getElementById(box.getAttribute('aria-controls'));
      arrow.setAttribute('visibility', box.checked ? 'visible' : 'hidden');
    });
    const added = extra.map(i => pages[i][0]).join(' and ');
    graph.setAttribute('aria-label', 'Club guide exchanges links with each of the other three pages.' +
      (added ? ' School news also links to ' + added + '.' : ''));

    const before = entries.map(e => e.el.hidden ? null : e.el.getBoundingClientRect().top);
    for (const e of entries) {
      e.hits = highlight(e.title, e.headingText, words) + highlight(e.copy, e.snippet, words);
      e.score = e.hits * pr[e.i];
      e.el.hidden = !e.hits;
    }
    const visible = entries.filter(e => e.hits).sort((a, b) => {
      if (Math.abs(b.score - a.score) > 1e-10) return b.score - a.score;
      return a.title.localeCompare(b.title);
    });
    const max = Math.max(0.5, ...visible.map(e => e.score));
    let place = 1;
    for (const [j, e] of visible.entries()) {
      if (j > 0 && Math.abs(e.score - visible[j - 1].score) > 1e-10) place = j + 1;
      e.rank.textContent = String(place);
      e.total.textContent = e.score.toFixed(3);
      e.calc.textContent = e.hits + (e.hits === 1 ? ' match' : ' matches') + ' × ' + pr[e.i].toFixed(4) + ' PageRank';
      e.fill.style.width = (100 * e.score / max) + '%';
      list.appendChild(e.el);
    }
    empty.hidden = visible.length > 0;
    empty.textContent = words.size ? 'No matching pages. Try “chess” or “theater”.' : 'Enter a keyword to see matching pages.';
    live.textContent = visible.length ? visible.map(e => e.rank.textContent + '. ' + e.title + ', score ' + e.total.textContent).join('. ') : empty.textContent;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const e of visible) {
        if (before[e.i] === null || !e.el.animate) continue;
        const dy = before[e.i] - e.el.getBoundingClientRect().top;
        if (Math.abs(dy) > 4) {
          e.el.animate([{transform: 'translateY(' + dy + 'px)'}, {transform: 'translateY(0px)'}],
            {duration: 320, easing: 'ease-out'});
        }
      }
    }
  }

  input.addEventListener('input', refresh);
  terms.forEach(button => button.addEventListener('click', () => {
    input.value = button.dataset.query;
    refresh();
  }));
  links.forEach(box => box.addEventListener('change', refresh));
  refresh();
  root.hidden = false;
})();
