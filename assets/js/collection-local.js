/* Filters, sorting, and pagination for the static collection catalog. */
(function () {
  const root = new URL('../../', document.currentScript.src);
  const grid = document.getElementById('main-collection-product-grid');
  const form = document.getElementById('CollectionFiltersForm');
  if (!grid || !form) return;
  const slug = location.pathname.split('/').pop().replace(/\.html$/, '');
  const language = document.documentElement.lang.toLowerCase().startsWith('en') ? 'en'
    : document.documentElement.lang.toLowerCase().startsWith('es') ? 'es' : 'pt';
  const labels = {
    pt: { results: 'resultados', showing: 'Mostrando', of: 'de', page: 'Página', next: 'Próximo', previous: 'Anterior', empty: 'Nenhum produto encontrado para esses filtros.' },
    en: { results: 'results', showing: 'Showing', of: 'of', page: 'Page', next: 'Next', previous: 'Previous', empty: 'No products match these filters.' },
    es: { results: 'resultados', showing: 'Mostrando', of: 'de', page: 'Página', next: 'Siguiente', previous: 'Anterior', empty: 'Ningún producto coincide con estos filtros.' }
  }[language];
  const unsupported = new Set(['most-relevant', 'best-selling', 'price-ascending', 'price-descending', 'created-ascending', 'created-descending']);
  const allowed = new Set(['manual', 'title-ascending', 'title-descending']);
  const normalize = text => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const colorWords = {
    black: ['black', 'preto', 'negro', 'midnight'], blue: ['blue', 'azul', 'aquamarine', 'turquoise', 'navy'],
    brown: ['brown', 'marrom', 'tea', 'coffee', 'chocolate', 'leopard', 'cheetah', 'tortoise', 'havana', 'honey'],
    gold: ['gold', 'dourado', 'golden', 'champagne'], gray: ['gray', 'grey', 'cinza', 'smoke'],
    green: ['green', 'verde', 'olive', 'emerald'], orange: ['orange', 'laranja', 'coral'],
    pink: ['pink', 'rosa', 'rose', 'flower'], purple: ['purple', 'roxo', 'violet', 'lilac'],
    red: ['red', 'vermelho', 'ruby', 'burgundy', 'wine'], silver: ['silver', 'prata'],
    transparent: ['transparent', 'transparente', 'clear', 'crystal', 'translucent'],
    white: ['white', 'branco', 'ivory'], yellow: ['yellow', 'amarelo', 'amber']
  };
  const swatchColors = { black:'#171717',blue:'#3d6ca2',brown:'#8b5a3c',gold:'#c7a44b',gray:'#858585',green:'#668b60',orange:'#df8b3f',pink:'#d687a4',purple:'#795990',red:'#c74245',silver:'#b5bcc4',transparent:'#f8f8f8',white:'#fff',yellow:'#e3c94f' };
  form.querySelectorAll('.facet-checkbox[title] .pattern').forEach(pattern => {
    const name = normalize(pattern.closest('.facet-checkbox').title);
    if (swatchColors[name]) {
      pattern.style.backgroundImage = name === 'transparent' ? 'linear-gradient(135deg,#fff 48%,#ccc 48%,#ccc 52%,#fff 52%)' : 'none';
      pattern.style.backgroundColor = swatchColors[name];
    }
  });
  const matchColor = (values, name) => {
    const words = colorWords[normalize(name)] || [normalize(name)];
    return values.some(value => words.some(word => normalize(value).includes(word)));
  };
  const checked = name => [...form.querySelectorAll(`input[name="${name}"]:checked`)]
    .map(input => input.nextElementSibling?.getAttribute('title') || input.nextElementSibling?.textContent.trim() || input.value);
  let items = [];
  let sort = 'manual';
  let page = 1;
  const size = 32;
  const sortSelect = document.getElementById('SortBy');
  const sortBox = document.querySelector('.toolbar-sort');
  function setView(columns) {
    const count = Math.max(1, Math.min(5, Number(columns) || 4));
    grid.classList.remove('productList', 'productGrid', 'column-2', 'column-3', 'column-4', 'column-5', 'list-2', 'list-3', 'list-4', 'list-5');
    if (count === 1) {
      grid.classList.add('productList', 'list-4');
    } else {
      grid.classList.add('productGrid', `column-${count}`, `list-${count}`);
    }
    document.querySelectorAll('[data-view-as] [data-col], [data-view-as-mobile] [data-col]').forEach(icon => {
      const active = Number(icon.dataset.col) === count;
      icon.classList.toggle('active', active);
      icon.setAttribute('aria-pressed', String(active));
    });
  }
  const sortStyle = document.createElement('style');
  sortStyle.textContent = '.toolbar:has(.local-sort-open),.toolbar-wrapper:has(.local-sort-open){position:relative!important;z-index:9999!important}.toolbar-sort.local-sort-open{position:relative!important;z-index:10000!important}.toolbar-sort.local-sort-open .dropdown-menu{display:block!important;opacity:1!important;visibility:visible!important;transition:none!important;animation:none!important;pointer-events:auto!important;position:absolute;z-index:10001!important;background:#fff;box-shadow:0 4px 16px #0002}';
  document.head.appendChild(sortStyle);
  const oldPagination = document.querySelector('#CollectionProductGrid .pagination-wrapper');
  const pager = oldPagination || document.createElement('div');
  pager.className = 'pagination-wrapper text-center local-collection-pagination';
  if (!oldPagination) grid.after(pager);

  function updateSortUi() {
    if (sortSelect) sortSelect.value = sort;
    document.querySelectorAll('[data-sort-by-item]').forEach(item => {
      item.classList.toggle('is-active', item.querySelector('[data-value]')?.dataset.value === sort);
    });
    const selected = document.querySelector(`[data-sort-by-item] [data-value="${sort}"]`);
    const title = selected?.textContent.trim() || sortSelect?.selectedOptions[0]?.textContent.trim();
    document.querySelectorAll('.toolbar-sort .label-tab .label-text').forEach(label => { if (title) label.textContent = title; });
  }

  function updateUrl(colors, photo) {
    const url = new URL(location.href);
    for (const key of ['page', 'sort_by', 'color', 'photochromic']) url.searchParams.delete(key);
    if (page > 1) url.searchParams.set('page', String(page));
    if (sort !== 'manual') url.searchParams.set('sort_by', sort);
    if (colors.length) url.searchParams.set('color', colors.join(','));
    if (photo.length) url.searchParams.set('photochromic', photo.join(','));
    history.replaceState(null, '', url);
  }

  function render() {
    const colors = checked('filter.v.option.cor');
    const photo = checked('filter.v.option.photochromic');
    let visible = items.filter(item =>
      (!colors.length || colors.some(color => matchColor(item.colors, color))) &&
      (!photo.length || photo.some(color => item.photo.some(value => normalize(value) === normalize(color))))
    );
    if (sort === 'title-ascending') visible.sort((a,b) => a.title.localeCompare(b.title, language));
    if (sort === 'title-descending') visible.sort((a,b) => b.title.localeCompare(a.title, language));
    const pages = Math.max(1, Math.ceil(visible.length / size));
    page = Math.max(1, Math.min(page, pages));
    const first = (page - 1) * size;
    grid.innerHTML = visible.slice(first, first + size).map(item => item.html).join('');
    grid.querySelectorAll('.scroll-trigger').forEach(el => el.classList.remove('scroll-trigger', 'animate--slide-in', 'scroll-trigger--offscreen'));
    if (!visible.length) grid.innerHTML = `<li class="local-collection-empty">${labels.empty}</li>`;
    document.querySelectorAll('.results-count').forEach(el => { el.textContent = `${visible.length} ${labels.results}`; });
    const makeButton = (number, text, extra = '') => `<li class="pagination-num"><button type="button" class="pagination__item ${extra}" data-local-page="${number}" aria-label="${labels.page} ${number}">${text}</button></li>`;
    const numbers = [];
    for (let n = 1; n <= pages; n++) {
      if (pages <= 7 || n === 1 || n === pages || Math.abs(n - page) <= 1) numbers.push(makeButton(n, n, n === page ? 'pagination__item--current' : ''));
      else if (numbers[numbers.length - 1] !== '<li class="pagination-ellipsis">…</li>') numbers.push('<li class="pagination-ellipsis">…</li>');
    }
    pager.innerHTML = `<nav class="pagination style--2 text-center" aria-label="${labels.page}"><div class="pagination-page-item pagination-page-total">${labels.showing} ${visible.length ? first + 1 : 0} - ${Math.min(first + size, visible.length)} ${labels.of} ${visible.length}</div><ul class="pagination__list list-unstyled" role="list">${page > 1 ? makeButton(page - 1, '‹', 'pagination__item--previous') : ''}${numbers.join('')}${page < pages ? makeButton(page + 1, '›', 'pagination__item--next') : ''}</ul></nav>`;
    const active = colors.length + photo.length;
    form.querySelectorAll('.refined-widgets').forEach(widget => { widget.style.display = active ? '' : 'none'; });
    updateSortUi();
    updateUrl(colors, photo);
  }

  window.addEventListener('change', event => {
    if (event.target.matches('#CollectionFiltersForm input[type="checkbox"]')) {
      event.stopImmediatePropagation(); page = 1; render();
    } else if (event.target.matches('#SortBy')) {
      event.stopImmediatePropagation(); sort = allowed.has(event.target.value) ? event.target.value : 'manual'; page = 1; render();
    }
  }, true);
  window.addEventListener('click', event => {
    const view = event.target.closest('[data-view-as] [data-col], [data-view-as-mobile] [data-col]');
    if (view) {
      event.preventDefault(); event.stopImmediatePropagation();
      setView(view.dataset.col);
      return;
    }
    const sortToggle = event.target.closest('.toolbar-sort .label-tab');
    if (sortToggle) {
      event.preventDefault(); event.stopImmediatePropagation();
      sortBox?.classList.toggle('local-sort-open');
      sortToggle.setAttribute('aria-expanded', String(sortBox?.classList.contains('local-sort-open')));
      return;
    }
    const option = event.target.closest('[data-sort-by-item] [data-value]');
    if (option) {
      event.preventDefault(); event.stopImmediatePropagation();
      sort = allowed.has(option.dataset.value) ? option.dataset.value : 'manual'; page = 1; render();
      sortBox?.classList.remove('local-sort-open');
      return;
    }
    const number = event.target.closest('[data-local-page]');
    if (number) {
      event.preventDefault(); event.stopImmediatePropagation();
      page = Number(number.dataset.localPage); render();
      document.getElementById('CollectionProductGrid')?.scrollIntoView({behavior:'smooth', block:'start'});
      return;
    }
    const clear = event.target.closest('.facets__clear-all,.js-facet-remove');
    if (clear && form.contains(clear)) {
      event.preventDefault(); event.stopImmediatePropagation();
      form.querySelectorAll('input[type="checkbox"]:checked').forEach(input => { input.checked = false; });
      page = 1; render();
    }
    if (!event.target.closest('.toolbar-sort')) sortBox?.classList.remove('local-sort-open');
  }, true);
  window.addEventListener('keydown', event => {
    const view = event.target.closest?.('[data-view-as] [data-col], [data-view-as-mobile] [data-col]');
    if (view && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault(); event.stopImmediatePropagation();
      setView(view.dataset.col);
    }
  }, true);
  form.addEventListener('submit', event => {
    event.preventDefault(); event.stopImmediatePropagation();
    if (document.body.classList.contains('open-mobile-sidebar')) document.querySelector('#halo-sidebar [data-close-sidebar]')?.click();
  }, true);

  for (const option of [...(sortSelect?.options || [])]) if (unsupported.has(option.value)) option.remove();
  document.querySelectorAll('[data-sort-by-item]').forEach(item => {
    if (unsupported.has(item.querySelector('[data-value]')?.dataset.value)) item.remove();
  });
  const params = new URLSearchParams(location.search);
  sort = allowed.has(params.get('sort_by')) ? params.get('sort_by') : 'manual';
  page = Number(params.get('page')) || 1;
  for (const [name,key] of [['filter.v.option.cor','color'],['filter.v.option.photochromic','photochromic']]) {
    const chosen = (params.get(key) || '').split(',').map(normalize);
    form.querySelectorAll(`input[name="${name}"]`).forEach(input => {
      input.checked = chosen.includes(normalize(input.nextElementSibling?.getAttribute('title') || ''));
    });
  }
  const catalogLanguage = language !== 'pt' && slug === 'acessorios' ? 'pt' : language;
  fetch(new URL(`assets/data/collections/${catalogLanguage}/${slug}.json`, root)).then(response => {
    if (!response.ok) throw new Error(`Catalog ${response.status}`);
    return response.json();
  }).then(data => {
    items = data.items;
    if (data.style) {
      const style = document.createElement('style');
      style.textContent = data.style;
      document.head.appendChild(style);
    }
    render();
  }).catch(error => console.error('Local collection catalog:', error));
})();
