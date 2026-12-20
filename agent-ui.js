/* Kontekst-agenten – fælles visning. Bruges af agent.html og agent-studio.html. */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const okUrl = u => /^https:\/\/[^\s"'<>()]+$/.test(String(u || ''));
  const hex = c => /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : null;
  function lum(h) { const n = parseInt(h.slice(1), 16); const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
  function shade(h, f) { const n = parseInt(h.slice(1), 16); const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * f)))); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); }

  function palette(p) {
    const cs = ((p && p.colors) || []).map(hex).filter(Boolean);
    const b = cs[0] || '#3047ff';
    const b2 = cs[1] || shade(b, .55);
    return { b, b2, bt: lum(b) > .45 ? '#141518' : '#ffffff' };
  }
  function fmtOf(a) {
    if (a.fmt) return a.fmt;
    const c = (a.ch || '').toLowerCase();
    if (/google|search|søg|sem/.test(c)) return 'search';
    if (/mail|nyhedsbrev|newsletter/.test(c)) return 'email';
    if (/display|banner|programmatic|dv360|gdn/.test(c)) return 'display';
    if (/story|stories|tiktok|snap|reels|shorts/.test(c)) return 'story';
    return 'feed';
  }
  const initials = n => esc(String(n || '?').replace(/A\/S|ApS/g, '').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase());
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };

  // ---------- én annonce som mockup ----------
  function adMock(a, brand, o) {
    o = o || {};
    const p = (brand && brand.profile) || {}, pal = palette(p), name = (brand && brand.name) || p.brand || '';
    const ce = o.editable ? ' contenteditable="true" spellcheck="true"' : '';
    const f = k => `<span data-f="${k}"${ce}>${esc(a[k])}</span>`;
    const v = a.variant || 'farve';
    const img = v === 'billede' && okUrl(p.image) ? p.image : '';
    const logo = okUrl(p.logo) ? p.logo : '';
    const av = `<span class="av" style="${logo ? `background-image:url('${esc(logo)}');background-color:#fff` : ''}">${logo ? '' : initials(name)}</span>`;
    const style = `--b:${pal.b};--b2:${pal.b2};--bt:${pal.bt}`;
    const dom = esc(host(p.url) || (brand && brand.domain) || '');
    switch (fmtOf(a)) {
      case 'search':
        return `<div class="ad search" style="${style}"><div class="sp">Sponsoreret</div><div class="url"><span class="fav" style="${logo ? `background-image:url('${esc(logo)}')` : ''}"></span><span>${esc(name)}<br><span style="color:#4d5156">${dom}</span></span></div><h5>${f('hl')}</h5><p>${f('bd')} ${f('cta')}</p></div>`;
      case 'display':
        return `<div class="ad display ${v === 'lys' ? 'lys' : ''}" style="${style}"><div class="lg">${esc(name)}</div><div><h5>${f('hl')}</h5><p>${f('bd')}</p></div><span class="cta">${f('cta')}</span></div>`;
      case 'email':
        return `<div class="ad email" style="${style}"><div class="hd">${av}${esc(name)}</div><div class="meta2"><b>${f('hl')}</b>Fra ${esc(name)}</div><div class="eb"><h5>${esc(a.hl)}</h5>${f('bd')}<br><span class="cta">${f('cta')}</span></div></div>`;
      case 'story':
        return `<div class="ad story ${img ? 'img' : ''} ${v === 'lys' ? 'lys' : ''}" style="${style}${img ? `;background-image:url('${esc(img)}')` : ''}"><div><div class="prog"></div><div class="top" style="padding:10px 0">${av}<span class="nm">${esc(name)}<small>Sponsoreret</small></span></div></div><div><h5>${f('hl')}</h5><p>${f('bd')}</p><span class="cta">${f('cta')}</span></div></div>`;
      default:
        return `<div class="ad feed" style="${style}"><div class="top">${av}<span class="nm">${esc(name)}<small>Sponsoreret</small></span></div><div class="body">${f('bd')}</div><div class="vis ${img ? 'img' : ''} ${v === 'lys' ? 'lys' : ''}" style="${img ? `background-image:url('${esc(img)}')` : ''}"><span class="mark">${esc(name)}</span><h5>${f('hl')}</h5></div><div class="bar"><span><span style="color:#6b6b6b;font-size:11.5px">${dom.toUpperCase()}</span><b>${esc(a.hl)}</b></span><span class="cta">${f('cta')}</span></div></div>`;
    }
  }

  // ---------- sektioner ----------
  function secHead(n, title, text) { return `<div class="sh"><div><span class="num">${esc(n)}</span><h2>${title}</h2></div><p>${text}</p></div>`; }

  function brandSec(D) {
    const p = D.brand.profile || {}, pal = palette(p), name = D.brand.name || p.brand;
    const logo = okUrl(p.logo) ? p.logo : '';
    const pill = (x, i) => `<span style="background:${i === 0 ? pal.b : i === 1 ? pal.b2 : 'var(--panel2)'};color:${i < 2 ? (lum(i === 0 ? pal.b : pal.b2) > .45 ? '#141518' : '#fff') : 'var(--ink)'};${i > 1 ? 'border:1px solid var(--rule)' : ''}">${esc(x)}</span>`;
    const li = a => (a || []).map(x => `<li>${esc(x)}</li>`).join('');
    return `<section class="sec" id="s-brand"><div class="wrap">${secHead('01 · Brand', 'Hvem er <span class="serif">brandet?</span>', 'Agenten læser forsiden og søger efter brandet. Brandløfte og brandsøjler bliver målestokken for alle forslag. Ret dem, hvis de rammer skævt.')}
<div class="brandgrid"><div class="card bcard"><div class="bhead"><span class="logo" style="${logo ? `background-image:url('${esc(logo)}')` : `background:${pal.b};color:${pal.bt}`}">${logo ? '' : initials(name)}</span><div><h3 style="font-size:22px">${esc(name)}</h3><span class="small mut">${okUrl(p.url) ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(host(p.url))}</a>` : esc(D.brand.domain || '')}</span></div></div>
<span class="tiny mut">Brandløfte</span><p class="promise serif">${esc(p.promise || p.what || '')}</p>
<span class="tiny mut">Brandsøjler</span><div class="pillars" style="margin-top:8px">${(p.pillars || []).map(pill).join('')}</div>
${D.brandnote ? `<div class="brandnote"><b>Dagens plan og brandet:</b> ${esc(D.brandnote)}</div>` : ''}</div>
<div class="card bcard"><dl class="dl"><dt>Sælger</dt><dd>${esc(p.what || '')}</dd><dt>Produkter</dt><dd>${esc((p.products || []).join(', '))}</dd><dt>Kunder</dt><dd>${esc((p.segments || []).join(', '))}</dd><dt>Tone</dt><dd>${esc(p.tone || '')}</dd><dt>Farver</dt><dd><div class="swatches">${[pal.b, pal.b2].map(c => `<i style="background:${c}" title="${c}"></i>`).join('')}</div></dd></dl>
<div class="vo"><div><span class="tiny" style="color:var(--ok)">Gør</span><ul>${li(p.dos)}</ul></div><div><span class="tiny" style="color:var(--no)">Undgår</span><ul>${li(p.donts)}</ul></div></div></div></div></div></section>`;
  }

  function sigSec(D) {
    return `<section class="sec" id="s-sig"><div class="wrap">${secHead('02 · Opfang', 'Dagens <span class="serif">signaler</span>', 'Offentlige kilder om vejr, handel, kalender, sport og nyheder. Kun det, kilderne faktisk siger, tæller.')}
<div class="sig">${(D.signals || []).map(s => `<article class="card"><span class="ty ${esc(s.ty)}">${esc(s.ty)}</span><h4>${esc(s.t)}</h4><p>${esc(s.d)}</p>${okUrl(s.url) ? `<a class="src" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.src)}</a>` : `<span class="src">${esc(s.src)}</span>`}</article>`).join('')}</div></div></section>`;
  }

  function decSec(D) {
    const ds = D.decisions || [];
    return `<section class="sec" id="s-dec"><div class="wrap">${secHead('03 · Beslut', 'Hvad er <span class="serif">værd at bruge?</span>', 'Hvert muligt kundeøjeblik vurderes på timing, kundefit og evidens. Agenten viser også, hvad den fravælger og hvorfor. B = forsøg, C = observationelle studier, D = antagelse.')}
<div class="dec">${ds.map(d => `<div class="card drow ${d.go ? '' : 'rej'}"><span class="score" style="--v:${+d.sc || 0};--c:${d.go ? 'var(--ok)' : 'var(--no)'}"><b>${+d.sc || 0}</b></span><div><h4>${esc(d.m)}</h4><p>${esc(d.s)}</p>${!d.go && d.why ? `<p style="color:var(--no)">${esc(d.why)}</p>` : ''}</div><div class="dseg small"><span class="lv">${esc(d.lv)}</span>${esc(d.ev || d.seg)}</div><span class="dbadge badge ${d.go ? 'go' : 'no'}">${d.go ? 'Videre' : 'Afvist'}</span></div>`).join('')}</div></div></section>`;
  }

  function adBlock(a, D, o, mi, ai) {
    const st = a.status || 'pending';
    const stTxt = { pending: 'Afventer', approved: 'Godkendt', rejected: 'Afvist' }[st];
    const p = D.brand.profile || {};
    const ctl = o.editable ? `<div class="ctl"><button class="btn s ok" data-act="approved">Godkend</button><button class="btn s no" data-act="rejected">Afvis</button><select data-act="variant" aria-label="Design"><option value="farve"${a.variant === 'farve' || !a.variant ? ' selected' : ''}>Brandfarve</option><option value="lys"${a.variant === 'lys' ? ' selected' : ''}>Lys</option>${okUrl(p.image) ? `<option value="billede"${a.variant === 'billede' ? ' selected' : ''}>Billede fra site</option>` : ''}</select><button class="btn s" data-act="copy">Kopiér</button></div>` : '';
    return `<div class="adwrap ${st}" data-mi="${mi}" data-ai="${ai}"><div class="meta"><span>${esc(a.ch)}</span>${o.editable ? `<span class="st ${st}">${stTxt}${a.edited ? ' · redigeret' : ''}</span>` : ''}</div>${adMock(a, D.brand, o)}${ctl}</div>`;
  }

  function momSec(D, o) {
    const pal = palette(D.brand.profile);
    return `<section class="sec" id="s-ads"><div class="wrap">${secHead('04 · Skab', 'Annoncer til <span class="serif">hvert øjeblik</span>', o.editable ? 'Klik i teksten for at rette den direkte i annoncen. Skift design, godkend eller afvis. Dine valg gemmes, og agenten tager hensyn til dem i morgen.' : 'Annoncerne vises i brandets farver i de formater, de skal køre i. I studiet kan man rette tekst og design direkte og godkende eller afvise.')}
${(D.moments || []).map((m, mi) => `<article class="card moment"><div class="mhead"><div><span class="tiny mut">Øjeblik ${mi + 1}</span><h3>${esc(m.t)}</h3><p>${esc(m.why)}</p></div></div>
<div class="fit" style="--bc:${pal.b}"><div><span class="tiny mut">Brandfit</span><div class="fitbar">${Array.from({ length: 10 }, (_, i) => `<i class="${i < (+m.fitScore || 0) ? 'on' : ''}"></i>`).join('')}</div></div><p>${m.pillar ? `<b>${esc(m.pillar)}:</b> ` : ''}${esc(m.fit || '')}</p></div>
<div class="ads">${(m.ads || []).map((a, ai) => adBlock(a, D, o, mi, ai)).join('')}</div>
${(m.guard || []).length ? `<div class="guard">${m.guard.map(g => `<span>✓ ${esc(g)}</span>`).join('')}</div>` : ''}</article>`).join('')}</div></section>`;
  }

  function bars(sc) { return `<div class="bars">${[['Kontekst', 'kontekst'], ['Brand', 'brand'], ['Klarhed', 'klarhed']].map(([l, k]) => `<div><span>${l}</span><s><i style="width:${(+sc[k] || 0) * 10}%"></i></s><b>${+sc[k] || 0}</b></div>`).join('')}</div>`; }

  function cmpSec(D, o) {
    const it = D.compare || [];
    const txt = it.length && it[0].source === 'website' ? 'Der var ingen nuværende annoncer, så agenten tog udgangspunkt i budskaberne på forsiden.' : 'Agenten sammenligner de nuværende annoncer med en udgave, der bruger dagens signaler og brandets løfte.';
    return `<section class="sec" id="s-cmp"><div class="wrap">${secHead('05 · Før og efter', 'Nuværende mod <span class="serif">optimeret</span>', txt + ' Scorerne er agentens vurdering, ikke målte resultater. Kun en test kan vise effekten.')}
<div class="cmp">${it.length ? it.map((c, i) => {
      const before = { ...c.orig, ch: c.ch, fmt: c.fmt }, after = { ...c.better, ch: c.ch, fmt: c.fmt, variant: c.variant };
      const st = c.status || 'pending';
      return `<article class="card citem" data-ci="${i}"><div class="meta" style="display:flex;justify-content:space-between;margin-bottom:12px"><span class="tiny mut">${esc(c.ch || 'Budskab')} · ${c.source === 'annonce' ? 'nuværende annonce' : 'fra forsiden'}</span>${o.editable ? `<span class="st ${st}">${{ pending: 'Afventer', approved: 'Godkendt', rejected: 'Afvist' }[st]}</span>` : ''}</div>
<div class="cgrid"><div class="side"><h4>Før</h4>${adMock(before, D.brand, {})}${bars(c.before || {})}<div class="gaps">${(c.gaps || []).map(g => `<span>${esc(g)}</span>`).join('')}</div></div><span class="arrow">→</span>
<div class="side after" data-cmp="1"><h4>Efter</h4>${adMock(after, D.brand, o)}${bars(c.after || {})}${o.editable ? `<div class="ctl" style="margin-top:10px"><button class="btn s ok" data-cact="approved">Godkend</button><button class="btn s no" data-cact="rejected">Afvis</button><button class="btn s" data-cact="copy">Kopiér</button></div>` : ''}</div></div>
<p class="why"><b>Hvad er ændret:</b> ${esc(c.why)}</p></article>`;
    }).join('') : '<div class="card empty">Ingen sammenligning i denne kørsel.</div>'}</div></div></section>`;
  }

  function testSec(D, o) {
    return `<section class="sec" id="s-test"><div class="wrap">${secHead('06 · Test og lær', 'Mål det, <span class="serif">gæt ikke</span>', 'Hvert øjeblik kommer med en test, så effekten kan måles. Skriv jeres volumen, så viser agenten, hvad testen kan opdage.')}
<div class="testgrid"><div class="card bcard"><span class="tiny mut">2×2-test med holdout</span><label class="small" style="display:block;margin-top:10px">Modtagere eller eksponeringer pr. uge<input class="field" id="tN" type="number" inputmode="numeric" min="1000" step="1000" value="${o.volume || 20000}"></label>
<label class="small" style="display:block;margin-top:10px">Nuværende konverteringsrate (%)<input class="field" id="tP" type="number" inputmode="decimal" min="0.1" step="0.1" value="2"></label>
<div class="cells" id="tCells"></div><div class="note" id="tNote"></div></div>
<div class="card bcard"><span class="tiny mut">Sådan lærer agenten</span><p style="margin:10px 0 0">Når et forslag godkendes eller afvises i studiet, gemmes valget og begrundelsen. Næste morgen får agenten de seneste valg med, så den lærer brandets grænser. Testresultater kan lægges ind på samme måde, så effekten måles i stedet for at blive antaget.</p>
${(D.learn || []).length ? `<div class="dec" style="margin-top:14px">${D.learn.slice(-6).reverse().map(l => `<div class="small"><span class="st ${l.action}">${l.action === 'approved' ? 'Godkendt' : 'Afvist'}</span> ${esc(l.t)}${l.note ? ' – ' + esc(l.note) : ''}</div>`).join('')}</div>` : ''}</div></div></div></section>`;
  }
  function testCalc(root) {
    const N = root.querySelector('#tN'), P = root.querySelector('#tP'); if (!N) return;
    const go = () => {
      const n = Math.max(0, +N.value || 0), p = Math.min(.5, Math.max(.001, (+P.value || 2) / 100));
      const cell = Math.round(n * .9 / 4), z2 = 2.8 * 2.8;
      let mde = .05; while (mde < 2 && z2 * p * (1 - p) / Math.pow(p * mde, 2) > cell) mde += .01;
      const inter = Math.ceil(4 * z2 * p * (1 - p) / Math.pow(p * mde, 2));
      root.querySelector('#tCells').innerHTML = [['A', 'Generisk'], ['B', 'Kundedata'], ['C', 'Kontekst'], ['D', 'Begge']].map((c, i) => `<div class="${i === 3 ? 'hl' : ''}"><span class="small mut">Gruppe ${c[0]}</span><b>${cell.toLocaleString('da-DK')}</b><span class="small">${c[1]}</span></div>`).join('');
      root.querySelector('#tNote').innerHTML = mde >= 2 ? 'Volumen er for lille til at måle en effekt. Saml flere uger, før I konkluderer.' : `10 % holdes udenfor. Med ${cell.toLocaleString('da-DK')} pr. gruppe kan testen opdage effekter på ca. <b>${Math.round(mde * 100)} %</b> eller mere (80 % styrke, 5 % signifikans). Samspillet mellem kundedata og kontekst kræver ca. ${inter.toLocaleString('da-DK')} pr. gruppe for samme effekt.`;
    };
    N.addEventListener('input', go); P.addEventListener('input', go); go();
  }

  function nav() {
    return `<nav class="subnav" aria-label="Resultat"><div class="wrap">${[['s-brand', 'Brand'], ['s-sig', 'Signaler'], ['s-dec', 'Beslutninger'], ['s-ads', 'Annoncer'], ['s-cmp', 'Før og efter'], ['s-test', 'Test']].map(([id, t]) => `<a href="#${id}">${t}</a>`).join('')}</div></nav>`;
  }

  function render(root, D, o) {
    o = o || {};
    root.innerHTML = nav() + brandSec(D) + sigSec(D) + decSec(D) + momSec(D, o) + cmpSec(D, o) + testSec(D, o);
    testCalc(root);
    const links = [...root.querySelectorAll('.subnav a')];
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id)); }), { rootMargin: '-40% 0px -55% 0px' });
      root.querySelectorAll('.sec').forEach(s => io.observe(s));
    }
    if (o.editable) wire(root, D, o);
  }

  function copyText(a) {
    const t = [a.hl, a.bd, a.cta].filter(Boolean).join('\n');
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast('Teksten er kopieret')).catch(() => toast('Kunne ikke kopiere'));
  }
  function toast(msg) {
    let t = document.querySelector('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 1800);
  }

  function wire(root, D, o) {
    root.addEventListener('focusout', e => {
      const el = e.target.closest('[data-f]'); if (!el || el.getAttribute('contenteditable') !== 'true') return;
      const f = el.dataset.f, val = el.textContent.trim();
      const w = el.closest('.adwrap'), c = el.closest('.citem');
      if (w) { const a = D.moments[+w.dataset.mi].ads[+w.dataset.ai]; if (a[f] === val) return; a[f] = val; a.edited = true; o.onAd && o.onAd(+w.dataset.mi, +w.dataset.ai, { [f]: val }); redraw(w.querySelector('.ad'), a); }
      else if (c) { const it = D.compare[+c.dataset.ci]; if (it.better[f] === val) return; it.better[f] = val; o.onCmp && o.onCmp(+c.dataset.ci, { better: { [f]: val } }); redraw(c.querySelector('.after .ad'), { ...it.better, ch: it.ch, fmt: it.fmt }); }
    });
    const redraw = (old, a) => setTimeout(() => { if (!old || old.contains(document.activeElement)) return; const tmp = document.createElement('div'); tmp.innerHTML = adMock(a, D.brand, o); old.replaceWith(tmp.firstElementChild); }, 0);
    root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest('[data-f]') && !e.shiftKey) { e.preventDefault(); e.target.blur(); } });
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-act],[data-cact]'); if (!b || b.tagName === 'SELECT') return;
      const w = b.closest('.adwrap'), c = b.closest('.citem');
      if (w && b.dataset.act) {
        const mi = +w.dataset.mi, ai = +w.dataset.ai, a = D.moments[mi].ads[ai];
        if (b.dataset.act === 'copy') return copyText(a);
        let note = '';
        if (b.dataset.act === 'rejected') { note = (window.prompt('Hvorfor afviser du? Agenten bruger begrundelsen i morgen. (valgfrit)') || '').slice(0, 140); }
        a.status = a.status === b.dataset.act ? 'pending' : b.dataset.act;
        o.onAd && o.onAd(mi, ai, { status: a.status, note });
        w.className = 'adwrap ' + a.status;
        const st = w.querySelector('.st'); st.className = 'st ' + a.status; st.textContent = { pending: 'Afventer', approved: 'Godkendt', rejected: 'Afvist' }[a.status] + (a.edited ? ' · redigeret' : '');
        o.onChange && o.onChange();
      }
      if (c && b.dataset.cact) {
        const i = +c.dataset.ci, it = D.compare[i];
        if (b.dataset.cact === 'copy') return copyText(it.better);
        it.status = it.status === b.dataset.cact ? 'pending' : b.dataset.cact;
        o.onCmp && o.onCmp(i, { status: it.status });
        const st = c.querySelector('.st'); st.className = 'st ' + it.status; st.textContent = { pending: 'Afventer', approved: 'Godkendt', rejected: 'Afvist' }[it.status];
        o.onChange && o.onChange();
      }
    });
    root.addEventListener('change', e => {
      const s = e.target.closest('select[data-act="variant"]'); if (!s) return;
      const w = s.closest('.adwrap'), mi = +w.dataset.mi, ai = +w.dataset.ai, a = D.moments[mi].ads[ai];
      a.variant = s.value; o.onAd && o.onAd(mi, ai, { variant: a.variant });
      const old = w.querySelector('.ad'); const tmp = document.createElement('div'); tmp.innerHTML = adMock(a, D.brand, o); old.replaceWith(tmp.firstElementChild);
    });
  }

  window.AgentUI = { esc, okUrl, render, adMock, palette, toast };
})();
