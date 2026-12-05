
/* ================= VACINA XSS ================= */
function escapeHtml(texto) {
  if (texto === null || texto === undefined) return '';
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

const CATEGORIA_SLUG = {
  'World Library': 'world-library',
  'Acessórios': 'acessorios',
  'Moda': 'moda',
  'Nhonga': 'nhonga',
};
function paraSlug(nome) {
  if (!nome) return '';
  return CATEGORIA_SLUG[nome] || nome
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function gerarSkeletonHTML(quantidade) {
  const n = quantidade || 4;
  return Array.from({ length: n }, () => `
    <div class="skeleton-card">
      <div class="skeleton-card__media"></div>
      <div class="skeleton-card__body">
        <div class="skeleton-line skeleton-line--title"></div>
        <div class="skeleton-line skeleton-line--desc"></div>
        <div class="skeleton-card__footer">
          <div class="skeleton-line skeleton-line--price"></div>
          <div class="skeleton-btn"></div>
        </div>
      </div>
    </div>
  `).join('');
}


function mostrarSkeletons() {
  document.querySelectorAll('[data-row], #categoryGrid, #popularGrid, .cat-grid').forEach((grid) => {
    if (grid.querySelector('.skeleton-card')) return;
    if (grid.children.length > 0) return; // já tem conteúdo
    grid.innerHTML = gerarSkeletonHTML(4);
  });
}

function numeroWhatsAppProduto(p) {
  const config = p && p.whatsappConfig;
  if (config && config.mode === 'custom') {
    const phone = String(config.phone || '').replace(/\D/g, '');
    if (phone.length >= 8 && phone.length <= 15) return phone;
  }
  return '258856178099';
}

async function carregarProdutosDaAPI() {
  try {
    const response = await fetch('https://yunnited-crew-backend.pages.dev/api/products');
    if (!response.ok) throw new Error('Erro na API');
    const data = await response.json();
    if (!data.success || !Array.isArray(data.items)) return;

    const produtosAPI = data.items.map((p, index) => ({
      id: p._id || p.id,
      nome: p.name,
      categoria: paraSlug(p.category),
      preco: Number(p.price) || 0,
      desc: p.description || '',
      imagem: p.image ? (p.image.startsWith("http") ? p.image : "https://yunnited-crew-backend.onrender.com" + p.image) : "",
      popular: Boolean(p.popular),
      badge: p.badge || '', icone: p.icone || '', svg: p.svg || '',
      whatsappConfig: p.whatsappConfig || null,
      criadoEm: p.createdAt || p.created_at || null,
      ordemAPI: index
    }));

    const idsAPI = new Set(produtosAPI.map(p => String(p.id)));
    const produtosLocais = PRODUTOS.filter(p => !idsAPI.has(String(p.id)));

    PRODUTOS.length = 0;
    PRODUTOS.push(...produtosLocais, ...produtosAPI);

    // Renderiza a categoria depois de os produtos estarem prontos
    if (typeof renderizarCategoria === 'function') {
      renderizarCategoria();
    }
  } catch (error) {
    console.error('Erro ao carregar API:', error);
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  renderizarCategoria();
  mostrarSkeletons();
  await carregarProdutosDaAPI();
  document.querySelectorAll('.skeleton-card').forEach((el) => el.remove());
  // Ano no rodapé
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Renderizar produtos populares
  const popularGrid = document.getElementById('popularGrid');
  if (popularGrid) {
    const marcadosPopulares = PRODUTOS.filter(p => p.popular);
    const populares = (marcadosPopulares.length ? marcadosPopulares : PRODUTOS).slice(0, 8);
    popularGrid.innerHTML = populares.map(p => criarCardProduto(p)).join('');
  }

  // Renderizar linhas por categoria na página inicial
  document.querySelectorAll('[data-row]').forEach(grid => {
    const cat = grid.getAttribute('data-row');

    // Faixa independente das novidades
    let faixa = grid.previousElementSibling;

    if (!faixa || !faixa.classList.contains('category-newest')) {
      faixa = document.createElement('div');
      faixa.className = 'category-newest';
      faixa.innerHTML = `
        <div class="category-newest__heading">Novidades</div>
        <div class="category-newest-grid"></div>
      `;
      grid.parentNode.insertBefore(faixa, grid);
    }

    const novidades = PRODUTOS
      .map((produto, posicao) => ({ produto, posicao }))
      .filter(item => item.produto.categoria === cat)
      .sort((a, b) => {
        const dataA = Date.parse(a.produto.criadoEm || '') || 0;
        const dataB = Date.parse(b.produto.criadoEm || '') || 0;

        if (dataA !== dataB) return dataB - dataA;

        const ordemA = a.produto.ordemAPI;
        const ordemB = b.produto.ordemAPI;

        if (ordemA !== undefined && ordemB !== undefined) {
          return ordemA - ordemB;
        }

        return a.posicao - b.posicao;
      })
      .slice(0, 3);

    const novidadesGrid = faixa.querySelector('.category-newest-grid');

    novidadesGrid.innerHTML = novidades.map(({ produto }) =>
      criarCardProduto(produto).replace(
        'class="product-card"',
        'class="product-card product-card--newest"'
      )
    ).join('');

    // Subtítulo da grelha principal
    let tituloDestaques = grid.previousElementSibling;

    if (
      !tituloDestaques ||
      !tituloDestaques.classList.contains('category-newest__heading') ||
      tituloDestaques.textContent.trim() !== 'Destaques'
    ) {
      tituloDestaques = document.createElement('div');
      tituloDestaques.className = 'category-newest__heading';
      tituloDestaques.textContent = 'Destaques';
      grid.parentNode.insertBefore(tituloDestaques, grid);
    }

    // Grelha original: permanece independente
    const itens = PRODUTOS.filter(p => p.categoria === cat).slice(0, 4);
    grid.innerHTML = itens.map(p => criarCardProduto(p)).join('');
  });

  

  
});


/* ================= RENDERIZAR PRODUTOS (CARROSSEL + RESTANTES) ================= */
function renderizarCategoria() {
  const categoryGrid = document.getElementById('categoryGrid');
  if (!categoryGrid) return;

  const cat = document.body.getAttribute('data-category');
  const todos = PRODUTOS.filter(p => p.categoria === cat);

  // Atualizar o contador no HTML
  const hint = document.querySelector('.section__head .section__hint');
  if (hint) hint.textContent = todos.length + ' livro(s) disponíveis';

  if (todos.length === 0) return;

  const top4 = todos.slice(0, 4);
  const restantes = todos.slice(4);

  categoryGrid.innerHTML = top4.map(p => criarCardProduto(p)).join('');

  let restGrid = document.getElementById('categoryRest');
  if (restantes.length > 0) {
    if (!restGrid) {
      const secao = document.createElement('section');
      secao.className = 'section';
      secao.innerHTML = `
        <div class="container">
          <div class="section__head" style="margin-top: 24px;">
            <h2><span class="dot"></span> Mais produtos</h2>
          </div>
          <div class="grid grid--4" id="categoryRest"></div>
        </div>
      `;
      const secaoAtual = categoryGrid.closest('.section') || categoryGrid.parentNode;
      secaoAtual.parentNode.insertBefore(secao, secaoAtual.nextSibling);
      restGrid = document.getElementById('categoryRest');
    }
    restGrid.innerHTML = restantes.map(p => criarCardProduto(p)).join('');
  } else if (restGrid) {
    restGrid.parentElement.parentElement.style.display = 'none';
  }
}


/* ===== FORMATAÇÃO DE PREÇOS E DESCRIÇÕES ===== */

function formatarPrecoProduto(valor) {
  const numero = Number(valor) || 0;

  if (numero === 0) return 'Grátis';

  if (numero >= 1000) {
    const compacto = (numero / 1000).toLocaleString('pt-MZ', {
      maximumFractionDigits: 2
    });
    return compacto + 'K MT';
  }

  return numero.toFixed(2).replace('.', ',') + ' MT';
}

function htmlDescricaoProduto(texto) {
  const completo = String(texto || '');
  const escape = valor => escapeHtml(valor);

  if (completo.length <= 30) {
    return escape(completo);
  }

  const curto = completo.slice(0, 30).trimEnd() + '...';

  return `
    <span class="yc-desc-expandivel">
      <span class="yc-desc-texto">${escape(curto)}</span>
      <button type="button"
        class="yc-desc-toggle"
        data-curto="${escape(curto)}"
        data-completo="${escape(completo)}"
        aria-expanded="false">Ver mais</button>
    </span>
  `;
}

document.addEventListener('click', evento => {
  const botao = evento.target.closest('.yc-desc-toggle');
  if (!botao) return;

  const expandido = botao.getAttribute('aria-expanded') === 'true';
  const texto = botao.parentElement.querySelector('.yc-desc-texto');

  if (!texto) return;

  texto.textContent = expandido
    ? botao.dataset.curto
    : botao.dataset.completo;

  botao.textContent = expandido ? 'Ver mais' : 'Ver menos';
  botao.setAttribute('aria-expanded', String(!expandido));
});

/* ===== FIM ===== */

function criarCardProduto(p) {
  const preco = formatarPrecoProduto(p.preco);
  const badge = p.badge ? `<span class="product-card__badge">${escapeHtml(p.badge)}</span>` : '';
  const msg = encodeURIComponent(`Olá YUNNITED CREW! Tenho interesse em: ${escapeHtml(p.nome)} (${escapeHtml(preco)}).`);

  const nomeCurto = String(p.nome || '').slice(0, 35);
  const descCurta = String(p.desc || '').slice(0, 90);

  const visual = p.imagem
    ? `<div class="product-card__image product-image-clickable"
          data-image="${escapeHtml(p.imagem)}"
          data-name="${nomeCurto.replace(/"/g, '&quot;')}"
          data-desc="${descCurta.replace(/"/g, '&quot;')}"
          data-categoria="${p.categoria || ''}"
          data-slug="${escapeHtml(paraSlug(p.nome))}"
          role="button"
          tabindex="0"
          aria-label="Ampliar imagem de ${escapeHtml(p.nome)}">
        <img src="${escapeHtml(p.imagem)}" alt="${escapeHtml(p.nome)}" loading="lazy">

        ${p.categoria !== 'nhonga' ? `
        <button
          class="product-image-like"
          type="button"
          aria-label="Curtir ${escapeHtml(p.nome)}"
          aria-pressed="false"
          title="Curtir"
          onclick="e.stopPropagation()">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20.8 8.7c0 5.5-8.8 10.4-8.8 10.4S3.2 14.2 3.2 8.7C3.2 5.8 5.1 4 7.7 4c1.7 0 3.1.9 4.3 2.3C13.2 4.9 14.6 4 16.3 4c2.6 0 4.5 1.8 4.5 4.7Z"/>
          </svg>
        </button>
        <button class="product-image-share" type="button" aria-label="Partilhar ${escapeHtml(p.nome)}" title="Partilhar">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="18" cy="5" r="3"/>
            <circle cx="6" cy="12" r="3"/>
            <circle cx="18" cy="19" r="3"/>
            <path d="M8.6 13.5l6.8 3.9M15.4 6.6L8.6 10.5"/>
          </svg>
        </button>
        <div class="product-share-menu" hidden>
          <button type="button" data-share="copy">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            Copiar link
          </button>
          <button type="button" data-share="whatsapp">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2m-3.6 4.2c.17 0 .34.01.48.01.16.01.36-.05.56.43.22.5.71 1.74.77 1.86.06.13.11.27.02.44-.08.16-.12.27-.25.41-.12.15-.26.33-.37.44-.12.12-.25.26-.11.51.15.25.65 1.07 1.4 1.73.96.86 1.77 1.12 2.02 1.25.25.12.39.1.54-.06.15-.17.63-.75.8-1 .17-.25.34-.21.57-.12.23.08 1.48.69 1.73.82.25.12.42.18.48.29.06.1.06.61-.15 1.21-.22.6-1.25 1.17-1.72 1.21-.47.05-.91.22-3.06-.63-2.59-1.01-4.22-3.64-4.35-3.8-.13-.17-1.03-1.36-1.03-2.6s.65-1.85.88-2.1c.23-.25.5-.31.67-.31"/></svg>
            WhatsApp
          </button>
          <button type="button" data-share="facebook">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.45 2.89h-2.33v6.99A10 10 0 0 0 22 12"/></svg>
            Facebook
          </button>
        </div>
        
        ` : ''}
      </div>`
    : `<div class="product-card__icon">${p.svg || p.icone}</div>`;

  return `
    <article class="product-card" data-slug="${escapeHtml(paraSlug(p.nome))}">
      ${badge}
      ${visual}

      <h3 class="product-card__name">${escapeHtml(p.nome)}</h3>
      <p class="product-card__desc">${htmlDescricaoProduto(p.desc)}</p>

      <div class="product-card__footer">
        <span class="product-card__price">${escapeHtml(preco)}</span>

        <a class="btn btn--wa btn--sm"
           href="https://wa.me/${escapeHtml(numeroWhatsAppProduto(p))}?text=${escapeHtml(msg)}"
           target="_blank"
           rel="noopener">
          <span class="material-symbols-outlined">shopping_cart</span>Comprar
        </a>
      </div>
    </article>
  `;
}

function iniciarModalProdutos() {
  if (document.getElementById('productImageModal')) return;

  document.body.insertAdjacentHTML('beforeend', `
    <div id="productImageModal" class="product-image-modal" aria-hidden="true">
      <div class="product-image-modal__backdrop"></div>

      <div class="product-image-modal__content" role="dialog" aria-modal="true">
        <div class="product-image-modal__media">
          <img class="product-image-modal__image" src="" alt="">
          <button class="product-image-modal__close" type="button" aria-label="Fechar">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </div>

        <div class="product-image-modal__info">
          <h3 class="product-image-modal__name"></h3>
          <p class="product-image-modal__desc"></p>
        </div>

        <div class="product-image-modal__bar">
          <button class="product-image-modal__like" type="button" aria-label="Curtir produto" aria-pressed="false">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20.8 8.7c0 5.5-8.8 10.4-8.8 10.4S3.2 14.2 3.2 8.7C3.2 5.8 5.1 4 7.7 4c1.7 0 3.1.9 4.3 2.3C13.2 4.9 14.6 4 16.3 4c2.6 0 4.5 1.8 4.5 4.7Z"/>
            </svg>
          </button>
          <button class="product-image-share product-image-share--modal" type="button" aria-label="Partilhar produto">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="18" cy="5" r="3"/>
              <circle cx="6" cy="12" r="3"/>
              <circle cx="18" cy="19" r="3"/>
              <path d="M8.6 13.5l6.8 3.9M15.4 6.6L8.6 10.5"/>
            </svg>
          </button>
          <div class="product-share-menu product-share-menu--modal" hidden>
            <button type="button" data-share="copy">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              Copiar link
            </button>
            <button type="button" data-share="whatsapp">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2m-3.6 4.2c.17 0 .34.01.48.01.16.01.36-.05.56.43.22.5.71 1.74.77 1.86.06.13.11.27.02.44-.08.16-.12.27-.25.41-.12.15-.26.33-.37.44-.12.12-.25.26-.11.51.15.25.65 1.07 1.4 1.73.96.86 1.77 1.12 2.02 1.25.25.12.39.1.54-.06.15-.17.63-.75.8-1 .17-.25.34-.21.57-.12.23.08 1.48.69 1.73.82.25.12.42.18.48.29.06.1.06.61-.15 1.21-.22.6-1.25 1.17-1.72 1.21-.47.05-.91.22-3.06-.63-2.59-1.01-4.22-3.64-4.35-3.8-.13-.17-1.03-1.36-1.03-2.6s.65-1.85.88-2.1c.23-.25.5-.31.67-.31"/></svg>
              WhatsApp
            </button>
            <button type="button" data-share="facebook">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.45 2.89h-2.33v6.99A10 10 0 0 0 22 12"/></svg>
              Facebook
            </button>
          </div>
        </div>
      </div>
    </div>
  `);

  const modal = document.getElementById('productImageModal');
  const modalImage = modal.querySelector('.product-image-modal__image');
  const modalName = modal.querySelector('.product-image-modal__name');
  const modalDesc = modal.querySelector('.product-image-modal__desc');
  const close = modal.querySelector('.product-image-modal__close');
  const backdrop = modal.querySelector('.product-image-modal__backdrop');
  const modalLike = modal.querySelector('.product-image-modal__like');

  function fecharModal() {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
  }

  function abrirModal(el) {
    modalImage.src = el.dataset.image;
    modalImage.alt = el.dataset.name || 'Imagem do produto';
    modalName.textContent = el.dataset.name || '';
    modalDesc.textContent = el.dataset.desc || '';

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  document.addEventListener('click', (e) => {
    const externalLike = e.target.closest('.product-image-like');

    if (externalLike) {
      e.preventDefault();
      e.stopPropagation();

      const ativo = externalLike.getAttribute('aria-pressed') === 'true';
      const novoEstado = !ativo;

      externalLike.setAttribute('aria-pressed', String(novoEstado));
      externalLike.classList.toggle('is-liked', novoEstado);
      return;
    }

    const image = e.target.closest('.product-image-clickable');
    if (image) abrirModal(image);

    if (e.target.closest('.product-image-modal__like')) {
      const ativo = modalLike.getAttribute('aria-pressed') === 'true';
      modalLike.setAttribute('aria-pressed', String(!ativo));
      modalLike.classList.toggle('is-liked', !ativo);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') fecharModal();

    const image = e.target.closest?.('.product-image-clickable');
    if (image && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      abrirModal(image);
    }
  });

  close.addEventListener('click', fecharModal);
  backdrop.addEventListener('click', fecharModal);
}

document.addEventListener('DOMContentLoaded', iniciarModalProdutos);


/* ================= MENU MOBILE ================= */

document.addEventListener('DOMContentLoaded', () => {
  const menuToggle = document.getElementById('menuToggle');
  const siteMenu = document.getElementById('siteMenu');

  if (!menuToggle || !siteMenu) return;

  function atualizarMenu(aberto) {
    siteMenu.classList.toggle('menu-open', aberto);
    menuToggle.classList.toggle('is-open', aberto);

    menuToggle.setAttribute('aria-expanded', String(aberto));
    menuToggle.setAttribute(
      'aria-label',
      aberto ? 'Fechar menu' : 'Abrir menu'
    );

    siteMenu.setAttribute('aria-hidden', String(!aberto));
  }

  menuToggle.addEventListener('click', () => {
    const aberto = !siteMenu.classList.contains('menu-open');
    atualizarMenu(aberto);
  });

  siteMenu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => atualizarMenu(false));
  });

  document.addEventListener('keydown', evento => {
    if (evento.key === 'Escape' &&
        siteMenu.classList.contains('menu-open')) {
      atualizarMenu(false);
      menuToggle.focus();
    }
  });

  atualizarMenu(false);
});

/* ================= SEARCH OVERLAY ================= */

function chipsDaCategoria(cat) {
  const mapa = {
    'world-library': ['Livro', 'Romance', 'Escolar', 'Marketing', 'Cultura', 'Psicologia'],
    'acessorios': ['iPhone', 'Samsung', 'USB', 'Fones', 'Carregador', 'Power Bank'],
    'moda': ['Chapéu', 'Camiseta', 'Calça', 'Vestido', 'Boné'],
    'nhonga': ['Vender', 'Divulgar', 'Suporte', 'Cadastro'],
  };
  return mapa[cat] || ['Livro', 'iPhone', 'Chapéu', 'Samsung', 'Marketing'];
}



document.addEventListener('DOMContentLoaded', iniciarSearchOverlay);


/* ================= PARTILHA ================= */
document.addEventListener('click', (e) => {
  // Abrir/fechar o menu
  const shareBtn = e.target.closest('.product-image-share');
  if (shareBtn) {
    e.preventDefault();
    e.stopPropagation();
    const menu = shareBtn.parentElement.querySelector('.product-share-menu');
    const estavaAberto = menu && !menu.hidden;
    // Fechar todos os outros
    document.querySelectorAll('.product-share-menu').forEach(m => m.hidden = true);
    document.querySelectorAll('.product-image-share.is-active').forEach(b => b.classList.remove('is-active'));
    if (!estavaAberto && menu) {
      menu.hidden = false;
      shareBtn.classList.add('is-active');
    }
    return;
  }

  // Fechar se clicar fora
  if (!e.target.closest('.product-share-menu')) {
    document.querySelectorAll('.product-share-menu').forEach(m => m.hidden = true);
    document.querySelectorAll('.product-image-share.is-active').forEach(b => b.classList.remove('is-active'));
  }

  // Ações do menu
  const action = e.target.closest('[data-share]');
  if (action) {
    e.preventDefault();
    e.stopPropagation();
    const card = action.closest('.product-card');
    const img = card?.querySelector('.product-image-clickable');
    const nome = img?.dataset.name || card?.querySelector('.product-card__name')?.textContent || 'produto';
    const priceEl = card?.querySelector('.product-card__price')?.textContent || '';
    const catProduto = img?.dataset.categoria || document.body.getAttribute('data-category') || '';
    const url = 'https://yunnited-crew.pages.dev/' + (catProduto ? catProduto + '.html' : '') + '?p=' + paraSlug(nome);
    const texto = `YUNNITED CREW — ${nome} (${priceEl}) \n${url}`;

    const tipo = action.dataset.share;
    if (tipo === 'copy') {
      const done = () => {
        action.classList.add('is-done');
        const original = action.innerHTML;
        action.innerHTML = '✓ Link copiado';
        setTimeout(() => { action.innerHTML = original; action.classList.remove('is-done'); }, 1600);
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(url).then(done).catch(() => {
          window.prompt('Copia o link:', url);
        });
      } else {
        window.prompt('Copia o link:', url);
      }
    } else if (tipo === 'whatsapp') {
      window.open('https://api.whatsapp.com/send?text=' + encodeURIComponent(texto), '_blank');
    } else if (tipo === 'facebook') {
      window.open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url), '_blank');
    }

    document.querySelectorAll('.product-share-menu').forEach(m => m.hidden = true);
    document.querySelectorAll('.product-image-share.is-active').forEach(b => b.classList.remove('is-active'));

    document.querySelectorAll('.product-share-menu').forEach(m => m.hidden = true);
    document.querySelectorAll('.product-image-share.is-active').forEach(b => b.classList.remove('is-active'));
  }
}, true);


/* ================= PARTILHA ================= */
document.addEventListener('click', (e) => {
  // Abrir/fechar o menu
  const shareBtn = e.target.closest('.product-image-share');
  if (shareBtn) {
    e.preventDefault();
    e.stopPropagation();
    const menu = shareBtn.parentElement.querySelector('.product-share-menu');
    const estavaAberto = menu && !menu.hidden;
    // Fechar todos os outros
    document.querySelectorAll('.product-share-menu').forEach(m => m.hidden = true);
    document.querySelectorAll('.product-image-share.is-active').forEach(b => b.classList.remove('is-active'));
    if (!estavaAberto && menu) {
      menu.hidden = false;
      shareBtn.classList.add('is-active');
    }
    return;
  }

  // Fechar se clicar fora
  if (!e.target.closest('.product-share-menu')) {
    document.querySelectorAll('.product-share-menu').forEach(m => m.hidden = true);
    document.querySelectorAll('.product-image-share.is-active').forEach(b => b.classList.remove('is-active'));
  }

  // Ações do menu
  const action = e.target.closest('[data-share]');
  if (action) {
    e.preventDefault();
    e.stopPropagation();
    const card = action.closest('.product-card');
    const img = card?.querySelector('.product-image-clickable');
    const nome = img?.dataset.name || card?.querySelector('.product-card__name')?.textContent || 'produto';
    const priceEl = card?.querySelector('.product-card__price')?.textContent || '';
    const catProduto = img?.dataset.categoria || document.body.getAttribute('data-category') || '';
    const url = 'https://yunnited-crew.pages.dev/' + (catProduto ? catProduto + '.html' : '') + '?p=' + paraSlug(nome);
    const texto = `YUNNITED CREW — ${nome} (${priceEl}) \n${url}`;

    const tipo = action.dataset.share;
    if (tipo === 'copy') {
      const done = () => {
        action.classList.add('is-done');
        const original = action.innerHTML;
        action.innerHTML = '✓ Link copiado';
        setTimeout(() => { action.innerHTML = original; action.classList.remove('is-done'); }, 1600);
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(url).then(done).catch(() => {
          window.prompt('Copia o link:', url);
        });
      } else {
        window.prompt('Copia o link:', url);
      }
    } else if (tipo === 'whatsapp') {
      window.open('https://api.whatsapp.com/send?text=' + encodeURIComponent(texto), '_blank');
    } else if (tipo === 'facebook') {
      window.open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url), '_blank');
    }

    document.querySelectorAll('.product-share-menu').forEach(m => m.hidden = true);
    document.querySelectorAll('.product-image-share.is-active').forEach(b => b.classList.remove('is-active'));
  }
});

/* ================= PRODUTO COMPARTILHADO ================= */
function abrirModalProdutoCompartilhado(p) {
  const modalExistente = document.getElementById('sharedProductModal');
  if (modalExistente) modalExistente.remove();

  const preco = formatarPrecoProduto(p.preco);
  const msg = encodeURIComponent('Olá YUNNITED CREW! Tenho interesse em: ' + p.nome + ' (' + preco + ').');
  const imagem = p.imagem
    ? '<img src="' + p.imagem + '" alt="' + p.nome + '" loading="lazy">'
    : '<div style="display:flex;align-items:center;justify-content:center;height:100%;"><span class="material-symbols-outlined" style="font-size:60px;color:#7c5cff">image</span></div>';

  // Últimos 5 produtos adicionados (ignorando o atual)
  const ultimos = (typeof PRODUTOS !== 'undefined' ? PRODUTOS : [])
    .filter(x => x.nome !== p.nome)
    .slice(-5)
    .reverse();

  const htmlUltimos = ultimos.length ? `
    <div class="shared-product__recent">
      <h4 class="shared-product__recent-title">Últimos adicionados</h4>
      <div class="shared-product__recent-list">
        ${ultimos.map(u => `
          <div class="recent-card" data-slug="${paraSlug(u.nome)}" role="button" tabindex="0">
            <div class="recent-card__img">
              ${u.imagem ? `<img src="${u.imagem}" alt="${u.nome}" loading="lazy">` : `<span class="material-symbols-outlined">image</span>`}
            </div>
            <span class="recent-card__name">${u.nome}</span>
          </div>
        `).join('')}
      </div>
    </div>
  ` : '';

  document.body.insertAdjacentHTML('beforeend', `
    <div id="sharedProductModal" class="shared-product" aria-hidden="false" role="dialog" aria-modal="true">
      <div class="shared-product__backdrop" data-close></div>
      <div class="shared-product__card">
        <button class="shared-product__close" type="button" data-close aria-label="Fechar">
          <span class="material-symbols-outlined">close</span>
        </button>

        <div class="shared-product__media">${imagem}</div>

        <div class="shared-product__body">
          <span class="shared-product__cat">${escapeHtml(p.categoria)}</span>
          <h2 class="shared-product__name">${escapeHtml(p.nome)}</h2>
          <p class="shared-product__desc">${htmlDescricaoProduto(p.desc)}</p>
          <div class="shared-product__price">${escapeHtml(preco)}</div>

          <div class="shared-product__actions">
            <a class="shared-product__buy" href="https://wa.me/${escapeHtml(numeroWhatsAppProduto(p))}?text=${escapeHtml(msg)}" target="_blank" rel="noopener">
              <span class="material-symbols-outlined">shopping_cart</span> Comprar no WhatsApp
            </a>
            <div class="shared-product__sub-actions">
              <button type="button" class="shared-product__like">
                <span class="material-symbols-outlined">favorite</span> Gosto
              </button>
              <button type="button" class="shared-product__share" data-share-url="${location.origin}/${escapeHtml(p.categoria)}.html?p=${escapeHtml(paraSlug(p.nome))}">
                <span class="material-symbols-outlined">share</span> Partilhar
              </button>
            </div>
          </div>

          ${htmlUltimos}

          <a href="${escapeHtml(p.categoria)}.html" class="shared-product__more-cat">
            Ver mais de ${escapeHtml(p.categoria)}
            <span class="material-symbols-outlined">arrow_forward</span>
          </a>
        </div>
      </div>
    </div>
  `);

  document.body.classList.add('modal-open');
  const modal = document.getElementById('sharedProductModal');

  // Fechar
  modal.querySelectorAll('[data-close]').forEach(el => {
    el.addEventListener('click', () => { modal.remove(); document.body.classList.remove('modal-open'); });
  });
  document.addEventListener('keydown', function onEsc(e) {
    if (e.key === 'Escape') { modal.remove(); document.body.classList.remove('modal-open'); document.removeEventListener('keydown', onEsc); }
  });

  // Botão Like
  const likeBtn = modal.querySelector('.shared-product__like');
  likeBtn.addEventListener('click', () => {
    likeBtn.classList.toggle('is-liked');
    likeBtn.querySelector('.material-symbols-outlined').style.fontVariationSettings = likeBtn.classList.contains('is-liked') ? "'FILL' 1" : "'FILL' 0";
  });

  // Botão Partilhar
  const shareBtn = modal.querySelector('.shared-product__share');
  shareBtn.addEventListener('click', async () => {
    const url = shareBtn.dataset.shareUrl;
    if (navigator.share) {
      try { await navigator.share({ title: p.nome, text: p.nome + ' — ' + preco, url }); return; } catch {}
    }
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      const original = shareBtn.innerHTML;
      shareBtn.innerHTML = '<span class="material-symbols-outlined">check</span> Copiado';
      setTimeout(() => shareBtn.innerHTML = original, 1600);
    }
  });

  // Sugeridos (últimos 5) - abrir ao clicar
  modal.querySelectorAll('.recent-card').forEach(card => {
    card.addEventListener('click', () => {
      const slug = card.dataset.slug;
      const novoProduto = PRODUTOS.find(x => paraSlug(x.nome) === slug);
      if (novoProduto) {
        modal.remove();
        document.body.classList.remove('modal-open');
        abrirModalProdutoCompartilhado(novoProduto);
      }
    });
  });
}

function iniciarProdutoCompartilhado() {
  const params = new URLSearchParams(location.search);
  const slug = params.get('p') || params.get('produto');
  if (!slug) return;

  let tentativas = 20;
  const tentar = () => {
    const produto = PRODUTOS.find(x => paraSlug(x.nome) === slug);
    if (produto) {
      const catAtual = document.body.getAttribute('data-category') || '';
      if (produto.categoria && catAtual !== produto.categoria) {
        // Estou na janela errada — redirecionar para a categoria certa
        location.replace('/' + produto.categoria + '.html?p=' + slug);
        return;
      }
      return abrirModalProdutoCompartilhado(produto);
    }
    if (tentativas-- > 0) return setTimeout(tentar, 150);
    console.warn('Produto não encontrado:', slug);
  };
  tentar();
}
document.addEventListener('DOMContentLoaded', iniciarProdutoCompartilhado);

/* ================= QUICK ACTIONS ================= */
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.quick-btn');
  if (!btn) return;
  const tipo = btn.dataset.quick;

  if (tipo === 'share') {
    const data = {
      title: 'YUNNITED CREW',
      text: 'YUNNITED CREW — O maior mercado Branco de Moçambique',
      url: location.origin,
    };
    if (navigator.share) {
      navigator.share(data).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(location.origin).then(() => {
        btn.classList.add('is-done');
        const span = btn.querySelector('span');
        const orig = span.textContent;
        span.textContent = 'Copiado';
        setTimeout(() => { span.textContent = orig; btn.classList.remove('is-done'); }, 1500);
      });
    }
    return;
  }

  if (tipo === 'feedback') {
    const msg = encodeURIComponent('Olá YUNNITED CREW! Tenho um feedback sobre o site: ');
    window.open('https://wa.me/258856178099?text=' + msg, '_blank');
    return;
  }

  if (tipo === 'refresh') {
    btn.classList.add('is-done');
    const icon = btn.querySelector('i');
    if (icon) icon.style.animation = 'spin 0.6s linear infinite';
    setTimeout(() => location.reload(), 300);
    return;
  }

  if (tipo === 'brightness') {
    const box = document.querySelector('.mobile-menu__brightness');
    if (box) box.hidden = !box.hidden;
  }
});

// Slider de brilho
document.addEventListener('input', (e) => {
  if (e.target.id !== 'brightnessRange') return;
  const val = Number(e.target.value) / 100;
  // Aplicar filtro de brilho ao conteúdo (fora do menu, para o próprio menu não ficar afetado)
  document.documentElement.style.setProperty('--site-brightness', val);
  document.body.style.filter = 'brightness(' + val + ')';
  try { localStorage.setItem('yc_brightness', String(val)); } catch {}
});

// Restaurar brilho guardado
document.addEventListener('DOMContentLoaded', () => {
  try {
    const saved = localStorage.getItem('yc_brightness');
    if (saved) {
      const val = Number(saved);
      document.body.style.filter = 'brightness(' + val + ')';
      const r = document.getElementById('brightnessRange');
      if (r) r.value = String(Math.round(val * 100));
    }
  } catch {}
});

// Animação de spin para o refresh
const spinStyle = document.createElement('style');
spinStyle.textContent = '@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }';
document.head.appendChild(spinStyle);

/* ================= VIEW TOGGLE (colunas / lista) ================= */
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.view-btn');
  if (!btn) return;
  const modo = btn.dataset.view;
  document.querySelectorAll('.view-btn').forEach(b => b.classList.toggle('is-active', b === btn));
  if (modo === 'list') document.body.classList.add('view-list');
  else document.body.classList.remove('view-list');
  try { localStorage.setItem('yc_view', modo); } catch {}
});

document.addEventListener('DOMContentLoaded', () => {
  try {
    const saved = localStorage.getItem('yc_view') || 'grid';
    if (saved === 'list') {
      document.body.classList.add('view-list');
      document.querySelectorAll('.view-btn').forEach(b => {
        b.classList.toggle('is-active', b.dataset.view === 'list');
      });
    }
  } catch {}
});

/* ================= PLACEHOLDER ANIMADO (por categoria) ================= */
document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('searchInput');
  if (!input) return;

  const FRASES = {
    'world-library': [
      'Pesquisar livros digitais...',
      'Pesquisar romances...',
      'Pesquisar e-books escolares...',
      'Pesquisar desenvolvimento pessoal...',
      'Pesquisar livros de cultura...',
      'Pesquisar psicologia...',
    ],
    'acessorios': [
      'Pesquisar iPhone...',
      'Pesquisar Samsung...',
      'Pesquisar cabos USB...',
      'Pesquisar fones bluetooth...',
      'Pesquisar carregadores...',
      'Pesquisar power banks...',
    ],
    'moda': [
      'Pesquisar camisetas...',
      'Pesquisar calças...',
      'Pesquisar chapéus...',
      'Pesquisar bonés...',
      'Pesquisar vestidos...',
      'Pesquisar peças de moda...',
    ],
    'nhonga': [
      'Pesquisar vendedores...',
      'Pesquisar negócios locais...',
      'Como divulgar o meu negócio?',
      'Como cadastrar produtos?',
    ],
    '_default': [
      'Pesquisar livros, acessórios, moda...',
      'Pesquisar livros digitais...',
      'Pesquisar romances...',
      'Pesquisar iPhone, Samsung...',
      'Pesquisar chapéus, bonés...',
      'Pesquisar e-books escolares...',
      'Pesquisar desenvolvimento pessoal...',
    ],
  };

  const cat = document.body.getAttribute('data-category') || '_default';
  const frases = FRASES[cat] || FRASES._default;

  let idx = 0, char = 0, apagando = false;
  const VELOCIDADE_ESCRITA = 60;
  const VELOCIDADE_APAGAR  = 25;
  const PAUSA_FIM          = 1800;
  const PAUSA_ENTRE        = 300;

  function tick() {
    const frase = frases[idx];
    if (!apagando) {
      char++;
      input.setAttribute('placeholder', frase.slice(0, char));
      if (char === frase.length) {
        apagando = true;
        return setTimeout(tick, PAUSA_FIM);
      }
      return setTimeout(tick, VELOCIDADE_ESCRITA);
    } else {
      char--;
      input.setAttribute('placeholder', frase.slice(0, char));
      if (char === 0) {
        apagando = false;
        idx = (idx + 1) % frases.length;
        return setTimeout(tick, PAUSA_ENTRE);
      }
      return setTimeout(tick, VELOCIDADE_APAGAR);
    }
  }

  // Pausa inicial
  setTimeout(tick, 900);
});

/* ================= CARROSSEL DE ANÚNCIOS ================= */
document.addEventListener('DOMContentLoaded', () => {
  const stage = document.getElementById('adsStage');
  if (!stage) return;
  const slides = stage.querySelectorAll('.ads-slide');
  const dots = document.querySelectorAll('.ads-dot');
  if (slides.length < 2) return;

  let atual = 0;
  let timer = null;
  const INTERVALO = 5000;

  function mostrar(i) {
    slides.forEach((el, idx) => el.classList.toggle('is-active', idx === i));
    dots.forEach((d, idx) => d.classList.toggle('is-active', idx === i));
    atual = i;
  }

  function proximo() {
    mostrar((atual + 1) % slides.length);
  }

  function iniciar() {
    parar();
    timer = setInterval(proximo, INTERVALO);
  }

  function parar() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  dots.forEach((d) => {
    d.addEventListener('click', () => {
      mostrar(Number(d.dataset.target));
      iniciar(); // reinicia contagem após interação
    });
  });

  // Pausar quando o separador perde foco
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) parar();
    else iniciar();
  });

  iniciar();
});

/* ================= HERO STORIES ================= */
function iniciarHeroStories() {
  const rail = document.getElementById('heroStoryRail');
  const stage = document.getElementById('heroStoryStage');
  if (!rail || !stage) return;

  const cats = [
    { slug: 'world-library', label: 'World Library', icon: 'menu_book' },
    { slug: 'acessorios',    label: 'Acessórios',    icon: 'headphones' },
    { slug: 'moda',          label: 'Moda',          icon: 'checkroom' },
    { slug: 'nhonga',        label: 'Nhonga',        icon: 'storefront' },
  ];

  // Último produto por categoria (o mais recente adicionado)
  const stories = [];
  cats.forEach((c) => {
    const doCat = PRODUTOS.filter((p) => p.categoria === c.slug);
    if (!doCat.length) return;
    const apiProducts = doCat.filter(p => String(p.id).length === 24);
    const maisRecente = apiProducts.length ? apiProducts[0] : doCat[doCat.length - 1];
    stories.push({
      ...c,
      produto: maisRecente,
      imagem: c.slug === 'world-library'
        ? 'imagens/livros-todos-generos.jpg'
        : maisRecente.imagem
    });
  });

  if (!stories.length) { document.getElementById('heroStories')?.remove(); return; }

  rail.innerHTML = stories.map((s, i) => `
    <button type="button" class="hero-story-dot ${i === 0 ? 'is-active' : ''}" data-i="${i}">
      <span class="hero-story-dot__ring">
        <span class="material-symbols-outlined">${escapeHtml(s.icon)}</span>
      </span>
      <span class="hero-story-dot__label">${escapeHtml(s.label)}</span>
    </button>
  `).join('');

  stage.innerHTML = stories.map((s, i) => {
    const p = s.produto;
    const preco = formatarPrecoProduto(p.preco);
    const media = s.imagem
      ? `<img src="${escapeHtml(p.imagem)}" alt="${escapeHtml(p.nome)}" loading="lazy">`
      : `<span class="material-symbols-outlined">${escapeHtml(s.icon)}</span>`;
    return `
      <article class="hero-story ${i === 0 ? 'is-active' : ''}" data-i="${i}">
        <div class="hero-story__media">${media}</div>
        <div class="hero-story__info">
          <span class="hero-story__tag">${escapeHtml(s.label)}</span>
          <h3>${escapeHtml(p.nome)}</h3>
          <p>${htmlDescricaoProduto(p.desc)}</p>
        </div>
        <div class="hero-story__footer">
          <span class="hero-story__price">${escapeHtml(preco)}</span>
          <a class="hero-story__cta" href="${escapeHtml(p.categoria)}.html">
            Ver <span class="material-symbols-outlined">arrow_forward</span>
          </a>
        </div>
      </article>
    `;
  }).join('');

  const dots = rail.querySelectorAll('.hero-story-dot');
  const slides = stage.querySelectorAll('.hero-story');
  let atual = 0, timer = null;
  const DURACAO = 5000;

  function mostrar(i) {
    atual = i;
    dots.forEach((d, idx) => d.classList.toggle('is-active', idx === i));
    slides.forEach((s, idx) => s.classList.toggle('is-active', idx === i));
    if (window.refreshIcons) window.refreshIcons();
  }
  function proximo() { mostrar((atual + 1) % stories.length); }
  function parar() { if (timer) clearInterval(timer); timer = null; }
  function iniciar() { parar(); timer = setInterval(proximo, DURACAO); }

  dots.forEach((d, idx) => {
    d.addEventListener('click', () => { mostrar(idx); iniciar(); });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) parar(); else iniciar();
  });

  iniciar();
}

document.addEventListener('DOMContentLoaded', () => {
  // Esperar PRODUTOS (podem vir da API) — até 4s
  let tentativas = 25;
  const tentar = () => {
    const temAPI = typeof PRODUTOS !== 'undefined' && PRODUTOS.some(p => String(p.id).length === 24);
    if (temAPI || tentativas-- <= 0) return iniciarHeroStories();
    setTimeout(tentar, 160);
  };
  tentar();
});

/* ================= CLIQUE NA CAIXA DO PRODUTO ================= */
document.addEventListener('click', (e) => {
  // Encontra a caixa do produto
  const card = e.target.closest('.product-card');
  if (!card) return;

  // Se clicou na imagem, no like, no share, no botão comprar ou dentro do menu de partilha,
  // ignora, porque esses já têm a sua própria função.
  if (
    e.target.closest('.product-image-clickable') ||
    e.target.closest('.product-image-like') ||
    e.target.closest('.product-image-share') ||
    e.target.closest('.product-share-menu') ||
    e.target.closest('.btn--wa') ||
    e.target.closest('.product-image-modal')
  ) {
    return;
  }

  // Se for um clique válido na caixa, abre a janela detalhada
  const slug = card.dataset.slug;
  if (slug && typeof PRODUTOS !== 'undefined') {
    const produto = PRODUTOS.find(x => paraSlug(x.nome) === slug);
    if (produto && typeof abrirModalProdutoCompartilhado === 'function') {
      abrirModalProdutoCompartilhado(produto);
    }
  }
});

/* ================= CARROSSEL HORIZONTAL (POPULARES E CATEGORIAS) ================= */
function inicializarCarrossel(idGrid) {
  const grid = document.getElementById(idGrid);
  if (!grid) return;

  let timer = null;
  let pauseUntil = 0;
  const INTERVALO = 4000;
  const PAUSA_MANUAL = 3000;
  let dotsCache = [];

  // Criar container de dots dinamicamente se não existir
  let dotsEl = grid.nextElementSibling;
  if (!dotsEl || !dotsEl.classList.contains('popular-dots')) {
    dotsEl = document.createElement('div');
    dotsEl.className = 'popular-dots';
    grid.parentNode.insertBefore(dotsEl, grid.nextSibling);
  }

  function atualizarFoco() {
    const cards = grid.querySelectorAll('.product-card');
    if (!cards.length) return;
    const gridRect = grid.getBoundingClientRect();
    const centroGrid = gridRect.left + gridRect.width / 2;
    let cardAtivo = null;
    let menorDistancia = Infinity;

    cards.forEach(card => {
      const rect = card.getBoundingClientRect();
      const centroCard = rect.left + rect.width / 2;
      const distancia = Math.abs(centroGrid - centroCard);
      if (distancia < menorDistancia) {
        menorDistancia = distancia;
        cardAtivo = card;
      }
      card.classList.remove('is-active');
    });

    if (cardAtivo) {
      cardAtivo.classList.add('is-active');
      if (dotsCache.length) {
        const idx = Array.from(cards).indexOf(cardAtivo);
        dotsCache.forEach((d, i) => d.classList.toggle('is-active', i === idx));
      }
    }
  }

  function gerarDots() {
    const cards = grid.querySelectorAll('.product-card');
    if (!cards.length) return;
    dotsEl.innerHTML = Array.from(cards).map((_, i) =>
      `<button type="button" class="popular-dot ${i === 0 ? 'is-active' : ''}" data-idx="${i}" aria-label="Produto ${i + 1}"></button>`
    ).join('');
    dotsCache = Array.from(dotsEl.querySelectorAll('.popular-dot'));
    dotsCache.forEach(dot => {
      dot.addEventListener('click', () => {
        const idx = Number(dot.dataset.idx);
        const cards = grid.querySelectorAll('.product-card');
        if (cards[idx]) {
          const gridRect = grid.getBoundingClientRect();
          const cRect = cards[idx].getBoundingClientRect();
          const offsetC = cRect.left - gridRect.left;
          const targetC = grid.scrollLeft + offsetC - (gridRect.width / 2) + (cRect.width / 2);
          grid.scrollTo({ left: targetC, behavior: 'smooth' });
          pauseUntil = Date.now() + PAUSA_MANUAL;
        }
      });
    });
  }

  grid.addEventListener('scroll', () => {
    if (window['_rafFoco_' + idGrid]) cancelAnimationFrame(window['_rafFoco_' + idGrid]);
    window['_rafFoco_' + idGrid] = requestAnimationFrame(atualizarFoco);
  }, { passive: true });

  const pausarPorInteracao = () => {
    pauseUntil = Date.now() + PAUSA_MANUAL;
  };

  grid.addEventListener('touchstart', pausarPorInteracao, { passive: true });
  grid.addEventListener('mousedown', pausarPorInteracao);
  grid.addEventListener('wheel', pausarPorInteracao, { passive: true });

  function proximoSlide() {
    if (Date.now() < pauseUntil || document.hidden) return;
    if (document.querySelector('.shared-product[aria-hidden="false"]')) return;
    if (document.querySelector('.product-image-modal.is-open')) return;

    const ativo = grid.querySelector('.product-card.is-active');
    if (!ativo) return;

    let proximo = ativo.nextElementSibling;
    if (!proximo || !proximo.classList.contains('product-card')) {
      proximo = grid.querySelector('.product-card');
    }

    if (proximo) {
      const gridRect = grid.getBoundingClientRect();
      const proxRect = proximo.getBoundingClientRect();
      const offsetProximo = proxRect.left - gridRect.left;
      const centroGrid = gridRect.width / 2;
      const centroProximo = proxRect.width / 2;
      const targetScroll = grid.scrollLeft + offsetProximo - centroGrid + centroProximo;
      grid.scrollTo({ left: targetScroll, behavior: 'smooth' });
    }
  }

  function iniciar() {
    if (timer) clearInterval(timer);
    gerarDots();
    timer = setInterval(proximoSlide, INTERVALO);
    atualizarFoco();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (timer) clearInterval(timer);
    } else {
      iniciar();
    }
  });

  let tentativas = 25;
  const aguardar = () => {
    if (grid.querySelectorAll('.product-card').length > 0) return iniciar();
    if (tentativas-- > 0) return setTimeout(aguardar, 200);
  };
  aguardar();
}

document.addEventListener('DOMContentLoaded', () => {
  inicializarCarrossel('popularGrid');
  inicializarCarrossel('categoryGrid');
});

/* Atualiza o contador no subtítulo "Todos os livros" */
document.addEventListener('DOMContentLoaded', () => {
  const hint = document.querySelector('.section__head .section__hint');
  if (hint && hint.textContent.trim() === 'Coleção disponível') {
    let tentativas = 20;
    const atualizar = () => {
      if (typeof PRODUTOS !== 'undefined' && PRODUTOS.length > 0) {
        const cat = document.body.getAttribute('data-category') || 'all';
        const total = cat === 'all' ? PRODUTOS.length : PRODUTOS.filter(p => p.categoria === cat).length;
        hint.textContent = `${total} livro(s) disponíveis`;
        return;
      }
      if (tentativas-- > 0) setTimeout(atualizar, 200);
    };
    atualizar();
  }
});

/* ================= SISTEMA DE FEEDBACK E PROTEÇÕES ================= */
(function() {
  if (!document.querySelector('.toast-container')) {
    const container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  window.showToast = function(msg, type = 'info') {
    const container = document.querySelector('.toast-container');
    if (!container) return;
    
    // Se estiver offline, não tenta carregar o ícone para não mostrar a palavra feia
    const isOffline = !navigator.onLine;
    let iconHTML = '';
    
    if (!isOffline) {
      let icon = 'info';
      if (type === 'success') icon = 'check_circle';
      if (type === 'error') icon = 'error';
      iconHTML = `<span class="material-symbols-outlined">${icon}</span>`;
    }

    const toast = document.createElement('div');
    toast.className = `toast is-${type}`;
    toast.innerHTML = `${iconHTML} <span>${escapeHtml(msg)}</span>`;
    
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  };

  // Intercetar links vazios
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a');
    if (link) {
      const href = link.getAttribute('href');
      if (!href || href === '#' || href.trim() === '') {
        e.preventDefault();
        window.showToast('Esta página ainda está a ser construída.', 'info');
      }
    }
  });

  // Fallback de imagens
  document.addEventListener('error', (e) => {
    if (e.target.tagName === 'IMG') {
      e.target.src = 'https://via.placeholder.com/300x300/1a1a22/7c5cff?text=Imagem+Indispon%C3%ADvel';
      e.target.style.objectFit = 'cover';
    }
  }, true);

  window.addEventListener('offline', () => {
    window.showToast('Sem ligação à internet.', 'error');
  });
})();

/* ================= RENDERIZAR MAIS PRODUTOS (APÓS API) ================= */

/* ================= FILTRO MODAL (QUADRO ESPECIAL) ================= */
document.addEventListener('DOMContentLoaded', () => {
  // 1. Criar o HTML do modal dinamicamente se não existir
  if (!document.getElementById('filterModal')) {
    const modalHTML = `
      <div id="filterModal" class="filter-modal">
        <div class="filter-modal__backdrop" id="filterModalClose"></div>
        <div class="filter-modal__content">
          <div class="filter-modal__head">
            <h3 class="filter-modal__title" id="filterModalTitle">Filtro</h3>
            <button class="filter-modal__close" id="filterModalBtnClose">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>
          <div class="filter-modal__body">
            <div class="filter-modal__grid" id="filterModalGrid"></div>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
  }

  const modal = document.getElementById('filterModal');
  const grid = document.getElementById('filterModalGrid');
  const title = document.getElementById('filterModalTitle');
  const btnClose = document.getElementById('filterModalBtnClose');
  const backdrop = document.getElementById('filterModalClose');

  function fecharModal() {
    modal.classList.remove('is-open');
    document.body.style.overflow = ''; // Devolve o scroll à página
  }

  btnClose.addEventListener('click', fecharModal);
  backdrop.addEventListener('click', fecharModal);

  // 2. Intercetar o clique nos filtros (.wl-genre)
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.wl-genre');
    if (!btn) return;

    // Prevenir o comportamento antigo (se existir)
    e.preventDefault();
    e.stopPropagation();

    // Atualizar o botão ativo
    document.querySelectorAll('.wl-genre').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    // Descobrir qual o filtro selecionado
    const genero = btn.dataset.genre;
    const nomeGenero = btn.textContent.trim();
    title.textContent = nomeGenero;

    // Filtrar os produtos
    const cat = document.body.getAttribute('data-category') || '';
    let produtosFiltrados = (typeof PRODUTOS !== 'undefined') ? PRODUTOS.filter(p => p.categoria === cat) : [];

    if (genero !== 'all') {
      const nomesGenero = {
        // World Library
        ebooks: ['ebook', 'e-book', 'ebooks', 'e-books'],
        romance: ['romance'],
        cultura: ['cultura'],
        desenvolvimento: ['desenvolvimento pessoal'],
        escolares: ['escolar', 'escolares', 'livro escolar'],
        programacao: ['programação', 'css', 'html', 'javascript', 'código', 'web', 'frontend', 'backend', 'dev'],
        
        // Acessórios
        celulares: ['celular', 'iphone', 'samsung', 'smartphone', 'telemóvel'],
        pecas: ['peça', 'peças', 'ecrã', 'bateria', 'tampa', 'reparação'],
        carregadores: ['carregador', 'power bank', 'carregamento'],
        cabos: ['cabo', 'usb', 'usb-c', 'lightning'],
        fones: ['fone', 'fones', 'headphone', 'airpods', 'bluetooth'],
        
        // Moda
        chapeus: ['chapéu', 'boné', 'snapback', 'bucket hat'],
        vestidos: ['vestido', 'saia'],
        calcas: ['calça', 'calças', 'jeans', 'calca'],
        camisas: ['camisa', 'camiseta', 'blusa', 't-shirt', 'oversize']
      };
      
      const palavrasChave = nomesGenero[genero] || [];
      
      produtosFiltrados = produtosFiltrados.filter(p => {
        const texto = (p.nome + ' ' + (p.desc || '')).toLowerCase();
        return palavrasChave.some(palavra => texto.includes(palavra));
      });
    }

    // Renderizar no modal
    if (produtosFiltrados.length === 0) {
      grid.innerHTML = '<p class="filter-modal__empty">Nenhum produto encontrado neste filtro.</p>';
    } else {
      grid.innerHTML = produtosFiltrados.map(p => criarCardProduto(p)).join('');
    }

    // Abrir o modal
    modal.classList.add('is-open');
    document.body.style.overflow = 'hidden'; // Bloquear o scroll de fundo
  });
});


/* ================= LIMPEZA DO OVERLAY AO CARREGAR ================= */
window.addEventListener('load', () => {
  const overlay = document.getElementById('searchOverlay');
  if (overlay) {
    overlay.classList.remove('is-open');
    overlay.style.display = 'none';
    document.body.style.overflow = '';
  }
});

function iniciarSearchOverlay() {
  const searchInput = document.getElementById('searchInput');
  if (!searchInput) return;

  const old = document.getElementById('searchOverlay');
  if (old) old.remove();

  document.body.insertAdjacentHTML('beforeend', `
    <div id="searchOverlay" class="search-overlay">
      <div class="search-overlay__inner">
      <div class="search-drag-handle" id="searchDragHandle"></div>
        <div class="search-overlay__head">
          <span class="material-symbols-outlined" style="color:#888;">search</span>
          <input id="searchOverlayInput" type="text" placeholder="Pesquisar produtos..." autocomplete="off">
          <button type="button" class="search-overlay__close" id="closeSearchBtn">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>
        <div class="search-overlay__chips" id="searchChips"></div>
        <div class="search-overlay__body" id="searchOverlayResults"></div>
      </div>
    </div>
  `);

  const overlay = document.getElementById('searchOverlay');
  const overlayInput = document.getElementById('searchOverlayInput');
  const resultsBox = document.getElementById('searchOverlayResults');
  const chipsBox = document.getElementById('searchChips');
  const closeBtn = document.getElementById('closeSearchBtn');

  // Verifica se estamos numa página de categoria específica
  const catPagina = document.body.getAttribute('data-category');
  
  let categoriaAtiva = catPagina || 'all';

  // Se estivermos numa categoria, esconde os botões (chips)
  if (catPagina) {
    chipsBox.style.display = 'none';
  } else {
    chipsBox.style.display = 'flex';
    const categorias = [
      { id: 'all', nome: 'Tudo' },
      { id: 'world-library', nome: 'World Library' },
      { id: 'acessorios', nome: 'Acessórios' },
      { id: 'moda', nome: 'Moda' },
      { id: 'nhonga', nome: 'Nhonga' }
    ];
    
    chipsBox.innerHTML = categorias.map(c => `
      <button class="search-chip ${c.id === categoriaAtiva ? 'is-active' : ''}" data-cat="${c.id}">
        ${c.nome}
      </button>
    `).join('');

    chipsBox.querySelectorAll('.search-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        categoriaAtiva = btn.dataset.cat;
        chipsBox.querySelectorAll('.search-chip').forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        renderResultados(overlayInput.value);
      });
    });
  }

  function renderResultados(termo) {
    const t = (termo || '').toLowerCase().trim();
    let itens = (typeof PRODUTOS !== 'undefined') ? PRODUTOS : [];

    if (categoriaAtiva !== 'all') {
      itens = itens.filter(p => p.categoria === categoriaAtiva);
    }

    if (t) {
      itens = itens.filter(p =>
        p.nome.toLowerCase().includes(t) ||
        (p.desc && p.desc.toLowerCase().includes(t))
      );
    }

    if (itens.length === 0) {
      resultsBox.innerHTML = '<p style="text-align:center; color:#888; margin-top:20px;">Nenhum produto encontrado.</p>';
      return;
    }

    resultsBox.innerHTML = `
      <div class="search-results-grid">
        ${itens.map(p => `
          <a href="${escapeHtml(p.categoria)}.html?p=${escapeHtml(paraSlug(p.nome))}" class="search-result-card">
            <div class="search-result-img">
              <img src="${p.imagem || ''}" alt="${escapeHtml(p.nome)}">
            </div>
            <div class="search-result-info">
              <h4>${escapeHtml(p.nome)}</h4>
              <span>${formatarPrecoProduto(p.preco)}</span>
            </div>
          </a>
        `).join('')}
      </div>
    `;
  }

  searchInput.addEventListener('click', (e) => {
    e.preventDefault();
    searchInput.blur();
    overlay.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    renderResultados('');
    setTimeout(() => overlayInput.focus(), 50);
  });

  closeBtn.addEventListener('click', () => {
    overlay.classList.remove('is-open');
    document.body.style.overflow = '';
    overlayInput.value = '';
  });

  overlayInput.addEventListener('input', (e) => renderResultados(e.target.value));

  // Lógica de Arrastar para Fechar
  const dragHandle = document.getElementById('searchDragHandle');
  const inner = document.querySelector('.search-overlay__inner');
  let startY = 0;
  let currentY = 0;

  if (dragHandle && inner) {
    dragHandle.addEventListener('touchstart', (e) => {
      startY = e.touches[0].clientY;
      inner.classList.add('is-dragging');
    }, { passive: true });

    dragHandle.addEventListener('touchmove', (e) => {
      currentY = e.touches[0].clientY;
      const diff = currentY - startY;
      if (diff > 0) { // Só permite arrastar para baixo
        inner.style.transform = `translateY(${diff}px)`;
      }
    }, { passive: true });

    dragHandle.addEventListener('touchend', (e) => {
      inner.classList.remove('is-dragging');
      const diff = currentY - startY;
      
      if (diff > 80) { // Se arrastar mais de 80px, fecha
        inner.style.transform = 'translateY(100%)';
        setTimeout(() => {
          overlay.classList.remove('is-open');
          document.body.style.overflow = '';
          inner.style.transform = 'translateY(0)'; // Reseta para a próxima vez
        }, 250);
      } else {
        // Se arrastar pouco, volta ao lugar
        inner.style.transform = 'translateY(0)';
      }
      startY = 0;
      currentY = 0;
    });
  }

}
