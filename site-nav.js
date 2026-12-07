/* IH4U shared top navigation (Malki's fixes list, 7-Dec): the homepage header on every other page.
   Each page keeps its own language switch logic (it sets <html lang> and listens to clicks on .lang / .lang-sw
   buttons, which this header carries); this script relabels the header and the menu whenever <html lang> changes,
   keeps the chosen language in every link, fits the header (the inline links give way to the menu button when they
   do not fit) and runs the menu panel (closes on a link, its close button, Escape or a tap outside). */
(function(){
  var T = {
    he: { 'nav.aria':'ניווט ראשי', 'nav.home':'דף הבית', 'nav.about':'אודות', 'nav.services':'השירותים שלנו', 'nav.projects':'פרויקטים והזדמנויות',
          'nav.calcHead':'מחשבון כושר רכישה', 'nav.calc':'מחשבון כושר רכישה', 'nav.docs':'מסמכים ומדריכים', 'nav.articles':'מאמרים', 'nav.contact':'צור קשר',
          'nav.cta':'לתיאום פגישת ייעוץ', 'lang.aria':'בחירת שפה', 'menu.open':'פתיחת התפריט', 'menu.close':'סגירת התפריט', 'menu.title':'תפריט',
          'wa.consult':'שלום, אשמח לתאם פגישת ייעוץ בנושא רכישת נכס בישראל.' },
    en: { 'nav.aria':'Main navigation', 'nav.home':'Home', 'nav.about':'About Us', 'nav.services':'Our Services', 'nav.projects':'Projects & Deals',
          'nav.calcHead':'Calculator', 'nav.calc':'Purchasing Power Calculator', 'nav.docs':'Documents & Guides', 'nav.articles':'Articles', 'nav.contact':'Contact',
          'nav.cta':'Book a Consultation', 'lang.aria':'Choose language', 'menu.open':'Open menu', 'menu.close':'Close menu', 'menu.title':'Menu',
          'wa.consult':'Hello, I would like to book a consultation about buying property in Israel.' },
    fr: { 'nav.aria':'Navigation principale', 'nav.home':'Accueil', 'nav.about':'Qui sommes-nous', 'nav.services':'Nos services', 'nav.projects':'Programmes et opportunités',
          'nav.calcHead':'Simulateur', 'nav.calc':'Simulateur de capacité d’achat', 'nav.docs':'Documents et guides', 'nav.articles':'Articles', 'nav.contact':'Contact',
          'nav.cta':'Prendre rendez-vous', 'lang.aria':'Choix de la langue', 'menu.open':'Ouvrir le menu', 'menu.close':'Fermer le menu', 'menu.title':'Menu',
          'wa.consult':'Bonjour, je souhaite prendre rendez-vous pour un conseil sur l’achat d’un bien en Israël.' }
  };
  /* Hebrew and English go to Malki, French goes to Joanne on her French number (the homepage rule) */
  var NUM = { he: '972544991022', en: '972544991022', fr: '33611748064' };
  var root = document.documentElement, head = document.getElementById('ih4uSiteNav');
  if (!head) return;
  var inner = head.querySelector('.sn-in'), menu = document.getElementById('ih4uMenu');

  function lang(){ var l = String(root.getAttribute('lang') || 'he').slice(0, 2).toLowerCase(); return T[l] ? l : 'he'; }
  function enc(s){ return encodeURIComponent(s).replace(/[!'()*]/g, function(c){ return '%' + c.charCodeAt(0).toString(16).toUpperCase(); }); }
  function withLang(href, l){
    var i = href.indexOf('#'), base = i < 0 ? href : href.slice(0, i), hash = i < 0 ? '' : href.slice(i);
    return base + (base.indexOf('?') < 0 ? '?' : '&') + 'lang=' + l + hash;
  }
  function each(sel, fn){ var list = document.querySelectorAll(sel), i; for (i = 0; i < list.length; i++) fn(list[i]); }

  function apply(){
    var l = lang(), t = T[l];
    each('[data-sn]', function(el){ var v = t[el.getAttribute('data-sn')]; if (v != null) el.textContent = v; });
    each('[data-sn-attr]', function(el){
      el.getAttribute('data-sn-attr').split(';').forEach(function(p){
        var c = p.indexOf(':'); if (c < 1) return;
        var v = t[p.slice(c + 1).trim()]; if (v != null) el.setAttribute(p.slice(0, c).trim(), v);
      });
    });
    each('a[data-sn-href]', function(a){ a.setAttribute('href', withLang(a.getAttribute('data-sn-href'), l)); });
    each('a[data-sn-wa]', function(a){ a.setAttribute('href', 'https://wa.me/' + NUM[l] + '?text=' + enc(t['wa.' + a.getAttribute('data-sn-wa')])); });
    each('.sn-lang button[data-lang], .sn-mlang button[data-lang]', function(b){
      if (b.getAttribute('data-lang') === l) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    fit();
  }

  /* the inline links give way to the menu button when they do not fit (always below 1180 px, above it only when a
     language's labels run long); if it is still too wide, the consultation button moves into the menu */
  function fit(){
    if (!inner) return;
    var over = function(){
      var cs = getComputedStyle(inner), gap = parseFloat(cs.columnGap) || 0, need = 0, n = 0, i, c;
      for (i = 0; i < inner.children.length; i++){
        c = inner.children[i];
        if (c.getClientRects().length){ need += c.getBoundingClientRect().width; n++; }
      }
      return need + gap * Math.max(0, n - 1) > inner.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + .5;
    };
    head.classList.remove('sn-compact', 'sn-tight');
    if (innerWidth > 1180 && over()) head.classList.add('sn-compact');
    if (over()) head.classList.add('sn-tight');
  }

  if (menu){
    var mBtn = document.getElementById('ih4uMenuBtn'), panel = menu.querySelector('.ih4u-menu-panel'), mX = document.getElementById('ih4uMenuClose'), isOpen = false, prevOverflow = '';
    var focusables = function(){
      return Array.prototype.filter.call(panel.querySelectorAll('a[href], button'), function(el){ return !el.disabled && el.getClientRects().length; });
    };
    var openMenu = function(){
      if (isOpen) return;
      isOpen = true;
      var top = Math.max(8, Math.round(head.getBoundingClientRect().bottom) - 4);
      panel.style.top = top + 'px'; panel.style.maxHeight = Math.max(200, innerHeight - top - 10) + 'px';
      menu.hidden = false;
      mBtn.setAttribute('aria-expanded', 'true');
      prevOverflow = root.style.overflow; root.style.overflow = 'hidden';
      mX.focus();
    };
    var closeMenu = function(){
      if (!isOpen) return;
      isOpen = false; menu.hidden = true;
      mBtn.setAttribute('aria-expanded', 'false');
      root.style.overflow = prevOverflow;
      if (mBtn.getClientRects().length) mBtn.focus({ preventScroll: true });
    };
    if (mBtn && panel && mX){
      mBtn.addEventListener('click', function(){ if (isOpen) closeMenu(); else openMenu(); });
      mX.addEventListener('click', closeMenu);
      menu.addEventListener('click', function(e){
        if (!panel.contains(e.target)) closeMenu();
        else if (e.target.closest('a[href]')) closeMenu();
      });
      document.addEventListener('keydown', function(e){
        if (!isOpen) return;
        if (e.key === 'Escape'){ e.preventDefault(); closeMenu(); return; }
        if (e.key !== 'Tab') return;
        var f = focusables(), first = f[0], last = f[f.length - 1];
        if (!panel.contains(document.activeElement)){ e.preventDefault(); first.focus(); }
        else if (e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
      });
      addEventListener('resize', function(){ if (isOpen && !mBtn.getClientRects().length) closeMenu(); });
    }
  }

  if (window.MutationObserver) new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['lang'] });
  addEventListener('resize', fit);
  addEventListener('load', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  apply();
})();
