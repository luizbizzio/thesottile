/* Product results stay inside the local search preview. */
(() => {
  const root = new URL('../../../../../', document.currentScript.src);
  const locale = document.documentElement.lang.toLowerCase().startsWith('en') ? 'en'
    : document.documentElement.lang.toLowerCase().startsWith('es') ? 'es' : 'pt';
  const labels = {
    pt: { heading: 'RESULTADOS DE PRODUTOS', empty: 'Nenhum produto encontrado.', close: 'Fechar busca' },
    en: { heading: 'PRODUCT RESULTS', empty: 'No products found.', close: 'Close search' },
    es: { heading: 'RESULTADOS DE PRODUCTOS', empty: 'No se encontraron productos.', close: 'Cerrar búsqueda' }
  }[locale];
  const normalize = value => String(value || '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const previewImage = value => {
    const url = new URL(value, root);
    // The larger local product photo is available for every swatch except this one.
    if (!url.pathname.endsWith('/Valentini_red_800x.webp5003.jpg'))
      url.pathname = url.pathname.replace('_800x.', '.');
    return url.href;
  };
  let dataPromise;
  const catalogData = () => dataPromise ||= Promise.all([
    fetch(new URL('assets/data/catalog-index.json', root)).then(response => {
      if (!response.ok) throw new Error(`Catalog ${response.status}`);
      return response.json();
    }),
    fetch(new URL('assets/data/related-swatches.json', root))
      .then(response => response.ok ? response.json() : {})
      .catch(() => ({}))
  ]);

  class LocalPredictiveSearch extends HTMLElement {
    connectedCallback() {
      this.input = this.querySelector('input[name="q"]');
      if (!this.input) return;
      this.box = document.createElement('section');
      this.box.className = 'local-search-preview';
      this.box.hidden = true;
      this.box.setAttribute('aria-label', labels.heading);
      this.box.setAttribute('aria-live', 'polite');
      this.input.closest('.field')?.after(this.box);
      this.input.addEventListener('input', () => this.showResults(false));
      this.addEventListener('click', event => {
        if (event.target.closest('.field, .local-search-preview')) event.stopPropagation();
      });
    }

    async showResults(submitted = true) {
      if (!this.input || !this.box) return;
      const query = this.input.value.trim();
      const request = this.lastRequest = (this.lastRequest || 0) + 1;
      if (query.length < (submitted ? 1 : 2)) {
        this.box.hidden = true;
        this.classList.remove('local-search-active');
        this.input.setAttribute('aria-expanded', 'false');
        return;
      }
      try {
        const [products, swatches] = await catalogData();
        if (request !== this.lastRequest) return;
        const matches = products.filter(item => normalize(item.title + ' ' + (item.keywords || ''))
          .includes(normalize(query))).slice(0, 12);
        this.box.replaceChildren();
        const top = document.createElement('div');
        top.className = 'local-search-heading-row';
        const heading = document.createElement('h2');
        heading.className = 'local-search-heading';
        heading.textContent = labels.heading;
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'local-search-close';
        close.setAttribute('aria-label', labels.close);
        close.textContent = '×';
        close.addEventListener('click', () => this.closeSearch());
        top.append(heading, close);
        this.box.append(top);
        if (matches.length) {
          const grid = document.createElement('div');
          grid.className = 'local-search-grid';
          for (const item of matches) grid.append(this.card(item, swatches));
          this.box.append(grid);
        } else {
          const empty = document.createElement('p');
          empty.className = 'local-search-empty';
          empty.textContent = labels.empty;
          this.box.append(empty);
        }
        this.box.hidden = false;
        this.box.scrollTop = 0;
        this.classList.add('local-search-active');
        this.input.setAttribute('aria-expanded', 'true');
      } catch (_) {
        this.box.hidden = true;
        this.classList.remove('local-search-active');
      }
    }

    closeSearch() {
      this.lastRequest = (this.lastRequest || 0) + 1;
      this.box.hidden = true;
      this.classList.remove('local-search-active');
      this.input.setAttribute('aria-expanded', 'false');
      const details = this.closest('.search_details');
      if (details) details.open = false;
      document.body.classList.remove('open_search_menu', 'open_search_mobile', 'open_search_desktop');
    }

    card(item, swatches) {
      const article = document.createElement('article');
      article.className = 'local-search-card';
      const href = new URL((locale === 'pt' ? '' : locale + '/') + item.url, root).href;
      const handle = item.url.split('/').pop().replace(/\.html$/, '');
      const colors = [...new Map((swatches[handle] || [])
        .map(color => [color.name + '|' + color.image, color])).values()];
      const media = document.createElement('a');
      media.className = 'local-search-media';
      media.href = href;
      let image;
      if (item.image) {
        image = document.createElement('img');
        image.src = previewImage(colors[0]?.image || item.image);
        image.alt = item.title;
        image.loading = 'eager';
        media.append(image);
      }
      article.append(media);
      if (colors.length) {
        const row = document.createElement('div');
        row.className = 'local-search-swatches';
        for (const [index, color] of colors.slice(0, 4).entries()) {
          const dot = document.createElement('button');
          dot.type = 'button';
          dot.className = 'local-search-swatch' + (index === 0 ? ' is-active' : '');
          dot.style.cssText = color.style;
          dot.title = color.name;
          dot.setAttribute('aria-label', color.name);
          dot.setAttribute('aria-pressed', String(index === 0));
          dot.addEventListener('click', event => {
            event.preventDefault();
            if (image) image.src = previewImage(color.image);
            row.querySelectorAll('.local-search-swatch').forEach(button => {
              button.classList.toggle('is-active', button === dot);
              button.setAttribute('aria-pressed', String(button === dot));
            });
          });
          row.append(dot);
        }
        if (colors.length > 4) {
          const more = document.createElement('span');
          more.className = 'local-search-more';
          more.textContent = `+ ${colors.length - 4}`;
          row.append(more);
        }
        article.append(row);
      }
      const title = document.createElement('a');
      title.className = 'local-search-title';
      title.href = href;
      title.textContent = item.title;
      article.append(title);
      return article;
    }
  }

  if (!customElements.get('predictive-search'))
    customElements.define('predictive-search', LocalPredictiveSearch);
})();
