(function () {
  if (window.__sottileLocalInteractions) return;
  window.__sottileLocalInteractions = true;
  const root = new URL('../../', document.currentScript.src);
  let activeSearchDetails;
  const keepDesktopSearchOpen = () => document.querySelectorAll('[data-search-menu]').forEach(control => {
    control.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      const details = control.closest('details');
      if (details) details.open = true;
      activeSearchDetails = details;
      document.body.classList.add('open_search_menu');
    });
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', keepDesktopSearchOpen, { once: true });
  else keepDesktopSearchOpen();
  const keepOpenSearchVisible = () => new MutationObserver(() => {
    if (activeSearchDetails?.open && !document.body.classList.contains('open_search_menu'))
      document.body.classList.add('open_search_menu');
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', keepOpenSearchVisible, { once: true });
  else keepOpenSearchVisible();
  document.addEventListener('click', event => {
    if (!event.isTrusted || !activeSearchDetails || activeSearchDetails.contains(event.target)) return;
    activeSearchDetails.open = false;
    activeSearchDetails = null;
    document.body.classList.remove('open_search_menu');
  }, true);
  const menuArrowStyle = document.createElement('style');
  menuArrowStyle.textContent = '#navigation-mobile .menu-lv-1 > a .icon-dropdown{pointer-events:auto!important;cursor:pointer}';
  document.head.appendChild(menuArrowStyle);
  // The original menu script treats parent links as submenu toggles on some
  // pages. Keep the arrow as the submenu control and make the link itself
  // navigate consistently on desktop and mobile.
  window.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
    const mobileArrow = event.target.closest('#navigation-mobile .menu-lv-1 > a .icon-dropdown');
    if (mobileArrow) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const item = mobileArrow.closest('.menu-lv-1');
      item.classList.remove('is-hidden', 'd-none');
      item.classList.add('is-open');
      return;
    }
    if (event.target.closest('[data-toggle-menu-mb], .icon-dropdown')) return;
    const link = event.target.closest('#HeaderNavigation a[href], #navigation-mobile .menu-lv-item a[href]');
    if (!link) return;
    const destination = new URL(link.href, location.href);
    if (destination.origin !== location.origin || !destination.pathname.endsWith('.html')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    location.assign(destination.href);
  }, true);
  const lang = document.documentElement.lang.toLowerCase().startsWith('es') ? 'es'
    : document.documentElement.lang.toLowerCase().startsWith('en') ? 'en' : 'pt';
  const copy = {
    pt: { title: 'Site em manutenção', buy: 'Estamos realizando manutenção no site. Compras e carrinho estarão disponíveis em breve.', form: 'Estamos realizando manutenção no site. Este formulário estará disponível em breve.', newsletter: 'Obrigado! Seu interesse foi registrado.', newsletterError: 'Não foi possível salvar sua solicitação neste navegador.', close: 'Fechar' },
    en: { title: 'Site under maintenance', buy: 'We are performing maintenance on the site. Purchases and the cart will be available soon.', form: 'We are performing maintenance on the site. This form will be available soon.', newsletter: 'Thank you! Your interest has been registered.', newsletterError: 'We could not save your request in this browser.', close: 'Close' },
    es: { title: 'Sitio en mantenimiento', buy: 'Estamos realizando tareas de mantenimiento en el sitio. Las compras y el carrito estarán disponibles pronto.', form: 'Estamos realizando tareas de mantenimiento en el sitio. Este formulario estará disponible pronto.', newsletter: '¡Gracias! Tu interés ha sido registrado.', newsletterError: 'No se pudo guardar tu solicitud en este navegador.', close: 'Cerrar' }
  }[lang];

  const collectionFonts = {
    milano: 'Playfair Display', louvre: 'Oooh Baby', stonehenge: 'Jockey One', frankfurt: 'Mitr',
    'taj-mahal': 'Metamorphous', shanghai: 'Prosto One', fuji: 'Vujahday Script',
    copacabana: 'Bad Script', 'machu-picchu': 'Turret Road', azteca: 'Tilt Prism',
    marrakesh: 'Atomic Age', anubis: 'Major Mono Display'
  };
  const menuFonts = document.createElement('style');
  menuFonts.textContent = Object.entries(collectionFonts).map(([slug, family]) =>
    `.sottile-collections-root .site-nav-link[href*="${slug}"],.sottile-collections-root .site-nav-link[href*="${slug}"] .text{font-family:"${family}"!important}`
  ).join('\n');
  document.head.appendChild(menuFonts);
  const markCollectionsMenu = () => document.querySelectorAll('.menu-lv-1').forEach(item => {
    const title = (item.querySelector(':scope > .menu-lv-1__action, :scope > a') || item.querySelector('.menu-lv-1__action'))?.textContent || '';
    const href = (item.querySelector(':scope > .menu-lv-1__action, :scope > a') || item.querySelector('.menu-lv-1__action'))?.getAttribute('href') || '';
    if (/coleções|collections|colecciones/i.test(title) || /(?:^|\/)collections(?:\.html)?(?:\?|$)/.test(href)) item.classList.add('sottile-collections-root');
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', markCollectionsMenu, { once: true });
  else markCollectionsMenu();
  if (/\/collections\/[^/]+\.html$/.test(location.pathname)) {
    const loadCollection = () => {
      const script = document.createElement('script');
      script.src = new URL('assets/js/collection-local.js', root).href;
      document.head.appendChild(script);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadCollection, { once: true });
    else loadCollection();
  }

  // Warm product images shortly before they enter the viewport, including
  // slides and collection cards added after the initial HTML is parsed.
  const warmProductImages = () => {
    if (!('IntersectionObserver' in window)) return;
    const seen = new WeakSet();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const img = entry.target;
        img.loading = 'eager';
        if (img.dataset.srcset) img.srcset = img.dataset.srcset;
        if (img.dataset.src) img.src = img.dataset.src;
        observer.unobserve(img);
      }
    }, { rootMargin: '600px 450px' });
    const watch = element => {
      if (element.matches?.('.product-item img') && !seen.has(element)) {
        seen.add(element);
        observer.observe(element);
      }
      element.querySelectorAll?.('.product-item img').forEach(img => {
        if (seen.has(img)) return;
        seen.add(img);
        observer.observe(img);
      });
    };
    const added = new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node instanceof Element) watch(node);
      }
    });
    document.querySelectorAll('[data-product-block], .sections-product-block, #main-collection-product-grid').forEach(section => {
      watch(section);
      added.observe(section, { childList: true, subtree: true });
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', warmProductImages, { once: true });
  else warmProductImages();

  // HTTrack saved related-product cards as text-only placeholders. Fill their
  // media from the product images already stored in this static copy.
  fetch(new URL('assets/data/catalog-index.json', root)).then(r => r.json()).then(rows => {
    const byHandle = new Map(rows.map(row => [row.url.split('/').pop().replace(/\.html$/, ''), row]));
    document.querySelectorAll('[data-product-block] .product-item').forEach(card => {
      const media = card.querySelector('.card-media');
      if (!media || media.querySelector('img')) return;
      const href = card.querySelector('a.card-title[href]')?.getAttribute('href') || '';
      const handle = href.split('/').pop().split('?')[0].replace(/\.html$/, '');
      const row = byHandle.get(handle);
      if (!row?.image) return;
      const img = document.createElement('img');
      img.src = new URL(row.image, root).href;
      img.alt = row.title;
      img.loading = 'lazy';
      img.style.cssText = 'display:block;width:100%;height:100%;object-fit:contain';
      media.appendChild(img);
      media.classList.remove('animated-loading');
    });
  }).catch(() => {});

  const fillRelatedSwatches = () => {
    if (!document.querySelector('[data-product-block]')) return;
    fetch(new URL('assets/data/related-swatches.json', root)).then(response => response.json()).then(groups => {
      document.querySelectorAll('[data-product-block] .product-item').forEach(card => {
        const title = card.querySelector('.card-title[href]');
        const info = card.querySelector('.card-information__wrapper');
        if (!title || !info || info.querySelector('.card-swatch')) return;
        const handle = title.getAttribute('href').split('/').pop().split('?')[0].replace(/\.html$/, '');
        const seen = new Set();
        const colors = (groups[handle] || []).filter(color => {
          const key = `${color.name}|${color.image}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        if (!colors?.length) return;
        const swatches = document.createElement('div');
        swatches.className = 'card-swatch text-left clearfix';
        const list = document.createElement('ul');
        list.className = 'swatch list-unstyled';
        for (const [index, color] of colors.entries()) {
          const item = document.createElement('li');
          item.className = 'item';
          const wrapper = document.createElement('div');
          wrapper.className = 'item-wrapper clearfix';
          const label = document.createElement('label');
          label.className = 'swatch-label' + (index === 0 ? ' is-active' : '');
          label.title = color.name;
          label.dataset.variantImg = new URL(color.image, root).href;
          label.setAttribute('aria-label', color.name);
          label.style.cursor = 'pointer';
          const pattern = document.createElement('span');
          pattern.className = 'pattern';
          pattern.style.cssText = color.style;
          label.appendChild(pattern);
          wrapper.appendChild(label);
          item.appendChild(wrapper);
          list.appendChild(item);
        }
        swatches.appendChild(list);
        info.insertBefore(swatches, title);
        card.classList.remove('scroll-trigger', 'animate--slide-in', 'scroll-trigger--offscreen');
        card.style.cursor = 'pointer';
      });
    }).catch(() => {});
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fillRelatedSwatches, { once: true });
  else fillRelatedSwatches();

  function notice(message) {
    let dialog = document.getElementById('sottile-local-notice');
    if (!dialog) {
      const style = document.createElement('style');
      style.textContent = '#sottile-local-notice{position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:20px}#sottile-local-notice>div{background:#fff;color:#222;width:min(440px,100%);padding:28px;box-shadow:0 10px 40px #0004;font:16px/1.5 Arial,sans-serif}#sottile-local-notice h2{margin:0 0 12px;font:600 24px/1.25 Arial,sans-serif}#sottile-local-notice p{margin:0 0 22px}#sottile-local-notice button{background:#222;color:#fff;border:0;padding:10px 22px;cursor:pointer}';
      document.head.appendChild(style);
      dialog = document.createElement('div');
      dialog.id = 'sottile-local-notice';
      dialog.setAttribute('role', 'alertdialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.innerHTML = '<div><h2></h2><p></p><button type="button"></button></div>';
      dialog.querySelector('h2').textContent = copy.title;
      dialog.querySelector('button').textContent = copy.close;
      dialog.querySelector('button').addEventListener('click', () => dialog.remove());
      dialog.addEventListener('click', e => { if (e.target === dialog) dialog.remove(); });
      document.body.appendChild(dialog);
    }
    dialog.querySelector('p').textContent = message;
    dialog.querySelector('button').focus();
  }

  function localPage(path) { return new URL(path, root).href; }
  const localizedPages = [
    ['pages/aviso-legal.html', 'pages/legal-notice.html', 'pages/aviso-legal.html'],
    ['pages/contato.html', 'pages/contact.html', 'pages/contacto.html'],
    ['pages/faq.html', 'pages/faq.html', 'pages/faq.html'],
    ['pages/nossa-tecnologia.html', 'pages/our-technology.html', 'pages/nuestra-tecnologia.html'],
    ['pages/politica-de-envio.html', 'pages/shipping-policy.html', 'pages/politica-de-envio.html'],
    ['pages/politica-de-privacidade.html', 'pages/privacy-policy.html', 'pages/politica-de-privacidad.html'],
    ['pages/termos-de-servico.html', 'pages/service-terms.html', 'pages/terminos-de-servicio.html'],
    ['pages/trocas-e-devolucoes.html', 'pages/exchanges-and-returns.html', 'pages/cambios-y-devoluciones.html']
  ];
  function localePath(target) {
    let path = location.pathname.slice(new URL('.', root).pathname.length);
    path = path.replace(/^(en|es)\//, '').replace(/^(en|es)\.html$/, 'index.html');
    if (!path || path === '/') path = 'index.html';
    const translated = localizedPages.find(pages => pages.includes(path));
    if (translated) path = translated[target === 'en' ? 1 : target === 'es' ? 2 : 0];
    return localPage((target === 'pt-BR' ? '' : target + '/') + path);
  }
  function productPath(handle) { return localPage((lang === 'pt' ? '' : lang + '/') + 'products/' + handle + '.html'); }


  function localSwatch(event) {
    if (!(event.target instanceof Element)) return;
    const swatch = event.target.closest('.product-item .swatch-label[data-variant-img]');
    if (!swatch) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const card = swatch.closest('.product-item');
    card.querySelectorAll('.swatch-label.is-active').forEach(label => label.classList.remove('is-active'));
    swatch.classList.add('is-active');
    const image = new URL(swatch.dataset.variantImg, location.href).href;
    card.querySelectorAll('.card-media img').forEach(img => {
      img.removeAttribute('srcset'); img.removeAttribute('data-srcset');
      img.src = image;
    });
  }
  window.addEventListener('click', localSwatch, true);
  window.addEventListener('mouseenter', localSwatch, true);

  window.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const card = event.target.closest('[data-product-block] .product-item');
    if (!card || event.target.closest('.swatch-label')) return;
    const href = card.querySelector('.card-title[href]')?.getAttribute('href');
    if (!href) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const handle = href.split('/').pop().split('?')[0].replace(/\.html$/, '');
    location.href = productPath(handle);
  }, true);

  window.addEventListener('click', function (event) {
    const language = event.target.closest('.localization-form .disclosure__link[data-value]');
    if (!language) return;
    event.preventDefault(); event.stopImmediatePropagation();
    location.href = localePath(language.dataset.value);
  }, true);

  if (/\/cart\.html$/.test(location.pathname)) {
    location.replace(localPage((lang === 'pt' ? '' : lang + '/') + 'index.html?maintenance=cart'));
    return;
  }
  if (new URLSearchParams(location.search).get('maintenance') === 'cart') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => notice(copy.buy), { once: true });
    else notice(copy.buy);
  }

  document.addEventListener('click', function (event) {
    const quick = event.target.closest('[data-open-quick-view-popup]');
    if (quick && quick.dataset.productHandle) {
      event.preventDefault(); event.stopImmediatePropagation();
      location.href = productPath(quick.dataset.productHandle);
      return;
    }
    const control = event.target.closest('a,button,input[type="submit"]');
    if (!control) return;
    const href = control.getAttribute('href') || '';
    const buying = control.matches('[data-sottile-disabled-commerce],[data-cart-sidebar],[data-btn-addtocart],button[name="add"],.platform-payment-button__button,[data-checkout-button]')
      || /(?:^|\/)cart(?:\.html|\b|\/)|checkouts?\b|platform\.com\/.*account|shop\.app\/pay/.test(href);
    if (buying) {
      event.preventDefault(); event.stopImmediatePropagation();
      notice(copy.buy);
    }
  }, true);

  document.addEventListener('submit', function (event) {
    const form = event.target;
    const action = form.getAttribute('action') || '';
    if (form.matches('form[role="search"]')) {
      event.preventDefault(); event.stopImmediatePropagation();
      form.closest('predictive-search')?.showResults(true);
    } else if (form.matches('.localization-form') || /\/localization(?:\?|$)/.test(action)) {
      event.preventDefault(); event.stopImmediatePropagation();
      const locale = new FormData(form).get('locale_code') || 'pt-BR';
      location.href = localePath(locale);
    } else if (form.hasAttribute('data-sottile-disabled-commerce') || /\/cart(?:\/add|\/update|\/change)?(?:\?|$)/.test(action)) {
      event.preventDefault(); event.stopImmediatePropagation(); notice(copy.buy);
    } else if (form.matches('.newsletter-form,#ContactFooter')) {
      event.preventDefault(); event.stopImmediatePropagation();
      const input = form.querySelector('input[type="email"]');
      if (!input?.reportValidity()) return;
      let message = copy.newsletter;
      try {
        const saved = JSON.parse(localStorage.getItem('sottile_newsletter_interest') || '[]');
        const email = input.value.trim().toLowerCase();
        if (!saved.some(row => row.email === email)) saved.push({ email, at: new Date().toISOString() });
        localStorage.setItem('sottile_newsletter_interest', JSON.stringify(saved));
        input.value = '';
      } catch (_) { message = copy.newsletterError; }
      let status = form.parentElement.querySelector('.local-newsletter-status');
      if (!status) {
        status = document.createElement('p');
        status.className = 'local-newsletter-status';
        status.setAttribute('role', 'status');
        status.style.cssText = 'margin:12px 0 0;color:#fff;font-size:14px;line-height:1.4';
        form.after(status);
      }
      status.textContent = message;
    } else if (/\/contact(?:#|\?|$)/.test(action)) {
      event.preventDefault(); event.stopImmediatePropagation(); notice(copy.form);
    }
  }, true);

  fetch(location.pathname, { method: 'HEAD', cache: 'no-store' }).then(response => {
    const serverDate = response.headers.get('Date');
    const year = serverDate && new Date(serverDate).getUTCFullYear();
    if (!year || year < 2025) return;
    document.querySelectorAll('p').forEach(paragraph => {
      if (/©\s*2025\s+The Sottile/.test(paragraph.textContent)) {
        paragraph.textContent = paragraph.textContent.replace(/©\s*2025\s+The Sottile/, `© ${year} The Sottile`);
      }
    });
  }).catch(() => {});
})();
