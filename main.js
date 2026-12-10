/* Plain JavaScript; all data and media are local, including for file:// use. */
(() => {
  'use strict';
  const data = window.LG_RESULTS;
  const copy = window.LG_COPY;
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  let language = 'en';
  try { language = localStorage.getItem('lg-mvsnet-language') === 'zh' ? 'zh' : 'en'; } catch (_) {}
  let benchmark = 'dtu';
  let comparison = 'depth-comparison';
  let galleryFilter = 'featured';
  let visibleScenes = [];
  let dialogItems = [];
  let dialogIndex = 0;
  let zoom = 1;
  const dialog = $('#image-dialog');
  const translate = key => copy[language][key] ?? copy.en[key] ?? key;
  const escape = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const variantName = name => copy[language].variants[name] || name;
  const datasetName = dataset => ({dtu:'DTU',intermediate:'T&T · Intermediate',advanced:'T&T · Advanced'}[dataset]);

  function renderBenchmark() {
    const isDtu = benchmark === 'dtu';
    const rows = isDtu ? [...data.dtu].sort((a,b) => a.overall-b.overall) : [...data.tanks].sort((a,b) => b[benchmark]-a[benchmark]);
    const headers = isDtu ? [translate('accuracy'),translate('completeness'),translate('overallCol')] : [translate('mean'),...(benchmark === 'intermediate' ? data.scenes_i : data.scenes_a)];
    const numbers = row => isDtu ? [row.accuracy,row.completeness,row.overall] : [row[benchmark],...Object.values(row[benchmark+'_scenes'])];
    const best = headers.map((_, i) => (isDtu ? Math.min : Math.max)(...rows.map(row => numbers(row)[i])));
    const table = $('#benchmark-table');
    table.innerHTML = `<caption class="sr-only">${escape(isDtu ? 'DTU · mm' : datasetName(benchmark)+' · F-score')}</caption><thead><tr><th scope="col">${escape(translate('method'))}</th>${headers.map(header => `<th scope="col">${escape(header)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr class="${row.method === 'LG-MVSNet' ? 'ours-row' : ''}"><th scope="row">${escape(row.method)}${row.method === 'LG-MVSNet' ? `<span class="method-tag">${escape(translate('ours'))}</span>` : ''}</th>${numbers(row).map((value,i) => `<td class="${value === best[i] ? 'best-cell' : ''}">${value.toFixed(isDtu ? 3 : 2)}</td>`).join('')}</tr>`).join('')}</tbody>`;
    $('#benchmark-note').textContent = translate(isDtu ? 'dtuNote' : 'tanksNote');
    $('#benchmark-csv').href = isDtu ? 'downloads/dtu.csv' : 'downloads/tanks.csv';
    $('#benchmark-panel').setAttribute('aria-labelledby','tab-'+benchmark);
  }

  function renderAblations() {
    const cols = [translate('accuracy'),translate('completeness'),translate('overallCol')];
    $('#operator-table').innerHTML = `<thead><tr><th scope="col">${escape(translate('operator'))}</th><th scope="col">${escape(translate('overallCol'))} (mm)</th></tr></thead><tbody>${data.operators.map(row => `<tr class="${row.variant.startsWith('LGDT') ? 'ours-row' : ''}"><td>${escape(variantName(row.variant))}</td><td>${row.overall.toFixed(3)}</td></tr>`).join('')}</tbody>`;
    $('#module-table').innerHTML = `<thead><tr><th scope="col">${escape(translate('variant'))}</th><th scope="col">GCFE</th><th scope="col">CGG</th><th scope="col">LGDT</th>${cols.map(col => `<th scope="col">${escape(col)} (mm)</th>`).join('')}</tr></thead><tbody>${data.modules.map(row => `<tr class="${row.variant === 'LG-MVSNet' ? 'ours-row' : ''}"><td>${escape(variantName(row.variant))}</td>${['gcfe','cgg','lgdt'].map(key => `<td>${row[key] ? '✓' : '—'}</td>`).join('')}${['accuracy','completeness','overall'].map(key => `<td>${row[key].toFixed(3)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  }

  function renderComparison() {
    const image = $('#comparison-image');
    image.src = `assets/figures/${comparison}.webp`;
    image.alt = copy[language].figureTitles[comparison];
    // Each source has its own aspect ratio; avoid retaining the previous tab's height.
    image.removeAttribute('width');
    image.removeAttribute('height');
    $('#comparison-zoom').dataset.figure = comparison;
    $('#comparison-caption').textContent = copy[language].captions[comparison];
    $('#comparison-pdf').href = `downloads/figures/${comparison}.pdf`;
    $('#comparison-panel').setAttribute('aria-labelledby', 'comparison-'+comparison);
  }

  function syncFilters() {
    $$('[data-filter]').forEach(button => {
      const active = button.dataset.filter === galleryFilter;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function renderGallery() {
    const query = $('#scene-search').value.toLowerCase().replace(/\s/g,'');
    visibleScenes = data.gallery.filter(scene => (galleryFilter === 'all' || (galleryFilter === 'featured' ? scene.featured : scene.dataset === galleryFilter)) && (scene.id+scene.name).toLowerCase().replace(/\s/g,'').includes(query));
    $('#gallery-grid').innerHTML = visibleScenes.map(scene => `<article class="gallery-card"><button type="button" class="gallery-image-button" data-gallery-scene="${escape(scene.id)}" aria-label="${escape(scene.name+' · '+translate('reconstruction'))}"><img src="${escape(scene.thumb)}" alt="${escape(scene.name+' · '+translate('reconstruction'))}" width="640" height="480" loading="lazy"><span class="expand-icon" aria-hidden="true">↗</span></button><div class="gallery-card-info"><h3>${escape(scene.name)}</h3><span class="dataset-tag">${escape(datasetName(scene.dataset))}</span></div></article>`).join('');
    $('#gallery-empty').hidden = visibleScenes.length !== 0;
    $('#gallery-count').textContent = translate('sceneCount').replace('{count}',visibleScenes.length);
    $('#show-all').hidden = galleryFilter === 'all';
  }

  function sizeDialogImage() {
    const image = $('#dialog-image');
    if (!image.naturalWidth) return;
    const view = $('#dialog-view');
    const maxWidth = Math.max(100,view.clientWidth-20);
    const maxHeight = Math.max(100,window.innerHeight*(window.innerWidth<440 ? .62 : .70)-20);
    const fitWidth = Math.min(maxWidth,maxHeight*image.naturalWidth/image.naturalHeight,image.naturalWidth);
    image.style.width = Math.round(fitWidth*zoom)+'px';
    $('#zoom-out').disabled = zoom <= 1;
    $('#zoom-in').disabled = zoom >= 3;
  }

  function updateDialog() {
    const item = dialogItems[dialogIndex];
    zoom = 1;
    $('#dialog-title').textContent = item.scene ? item.scene.name : copy[language].figureTitles[item.figure];
    $('#dialog-subtitle').textContent = item.scene ? datasetName(item.scene.dataset)+' · '+translate('reconstruction') : 'LG-MVSNet';
    const image = $('#dialog-image');
    image.style.width = '100%';
    image.onload = sizeDialogImage;
    image.src = item.image;
    image.alt = $('#dialog-title').textContent;
    $('#dialog-download').href = item.image;
    $('#dialog-download').setAttribute('download',item.image.split('/').pop());
    $('#dialog-position').textContent = (dialogIndex+1)+' / '+dialogItems.length;
    $('#dialog-prev').disabled = dialogItems.length <= 1;
    $('#dialog-next').disabled = dialogItems.length <= 1;
    $('#dialog-view').scrollTo(0,0);
    if (image.complete) sizeDialogImage();
  }

  function openImages(items,index) {
    dialogItems = items;
    dialogIndex = index;
    dialog.showModal();
    document.body.classList.add('body-dialog-open');
    updateDialog();
    $('#dialog-close').focus();
  }

  function openScene(id,list) {
    openImages(list.map(scene => ({scene,image:scene.image})),list.findIndex(scene => scene.id === id));
  }

  function stepDialog(direction) {
    if (dialogItems.length <= 1) return;
    dialogIndex = (dialogIndex+direction+dialogItems.length)%dialogItems.length;
    updateDialog();
  }

  function closeDialog() {
    dialog.close();
    document.body.classList.remove('body-dialog-open');
  }

  function applyLanguage() {
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
    document.title = language === 'zh' ? 'LG-MVSNet | 局部几何引导的分布传输' : 'LG-MVSNet | Local Geometry-Guided Distribution Transport';
    $$('[data-i18n]').forEach(element => { element.innerHTML = translate(element.dataset.i18n); });
    $$('[data-i18n-placeholder]').forEach(element => { element.placeholder = translate(element.dataset.i18nPlaceholder); });
    $('#language-toggle').textContent = language === 'en' ? '中文' : 'EN';
    $('#language-toggle').setAttribute('aria-label', language === 'en' ? 'Switch to Chinese' : '切换为英文');
    [['#dialog-close','close'],['#dialog-prev','previous'],['#dialog-next','next'],['#zoom-in','zoomIn'],['#zoom-out','zoomOut']].forEach(([selector,key]) => $(selector).setAttribute('aria-label',translate(key)));
    renderBenchmark();renderAblations();renderComparison();renderGallery();
    if (dialog.open) updateDialog();
  }

  function activateTab(button,buttons,action) {
    buttons.forEach(tab => {
      const selected = tab === button;
      tab.classList.toggle('active',selected);
      tab.setAttribute('aria-selected',String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    action(button);
  }

  function wireTabs(selector,action) {
    const buttons = $$(selector);
    buttons.forEach(button => {
      button.addEventListener('click',() => activateTab(button,buttons,action));
      button.addEventListener('keydown',event => {
        if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
        event.preventDefault();
        const index = buttons.indexOf(button);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length-1 : (index+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
        activateTab(buttons[next],buttons,action);buttons[next].focus();
      });
    });
  }

  wireTabs('[data-benchmark]',button => { benchmark=button.dataset.benchmark;renderBenchmark(); });
  wireTabs('[data-comparison]',button => { comparison=button.dataset.comparison;renderComparison(); });
  $$('[data-filter]').forEach(button => button.addEventListener('click',() => {galleryFilter=button.dataset.filter;syncFilters();renderGallery();}));
  $('#show-all').addEventListener('click',() => {galleryFilter='all';$('#scene-search').value='';syncFilters();renderGallery();});
  $('#scene-search').addEventListener('input',() => {if(galleryFilter==='featured'){galleryFilter='all';syncFilters();}renderGallery();});
  $('#language-toggle').addEventListener('click',() => {language=language==='en'?'zh':'en';try{localStorage.setItem('lg-mvsnet-language',language);}catch(_){}applyLanguage();});
  document.addEventListener('click',event => {
    const scene = event.target.closest('[data-gallery-scene]');
    const showcase = event.target.closest('[data-scene]');
    const figure = event.target.closest('[data-figure]');
    if(scene)openScene(scene.dataset.galleryScene,visibleScenes);
    else if(showcase)openScene(showcase.dataset.scene,data.gallery);
    else if(figure)openImages([{figure:figure.dataset.figure,image:`assets/figures/${figure.dataset.figure}.webp`}],0);
  });
  $('#dialog-close').addEventListener('click',closeDialog);
  dialog.addEventListener('close',() => document.body.classList.remove('body-dialog-open'));
  dialog.addEventListener('cancel',() => document.body.classList.remove('body-dialog-open'));
  dialog.addEventListener('click',event => {if(event.target!==dialog)return;const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeDialog();});
  $('#dialog-prev').addEventListener('click',() => stepDialog(-1));
  $('#dialog-next').addEventListener('click',() => stepDialog(1));
  $('#zoom-in').addEventListener('click',() => {zoom=Math.min(3,zoom+.5);sizeDialogImage();});
  $('#zoom-out').addEventListener('click',() => {zoom=Math.max(1,zoom-.5);sizeDialogImage();});
  $('#zoom-reset').addEventListener('click',() => {zoom=1;sizeDialogImage();$('#dialog-view').scrollTo(0,0);});
  document.addEventListener('keydown',event => {if(!dialog.open)return;if(event.key==='ArrowLeft'){event.preventDefault();stepDialog(-1);}if(event.key==='ArrowRight'){event.preventDefault();stepDialog(1);}});
  window.addEventListener('resize',() => {if(dialog.open)sizeDialogImage();});
  const arxivLink = document.querySelector('#arxiv-link');
  const arxivUrl = window.LG_SITE?.arxivUrl || '';
  if (arxivLink && /^https:\/\/arxiv\.org\/abs\/\S+$/.test(arxivUrl)) {
    arxivLink.href = arxivUrl;
    arxivLink.hidden = false;
  }
  applyLanguage();
})();
