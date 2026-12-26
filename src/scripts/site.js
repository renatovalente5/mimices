/* Mimices — o comportamento das páginas (sem dependências).
   O carrinho está em carrinho.js; os dois vão no mesmo ficheiro, este primeiro.
   (A base é o da Pokóto Wood.) */
/* As visitas do site: a página e de onde se veio, sem cookies nem nada guardado no browser. Recarregar ou voltar atrás não é outra visita. */
try { if (!navigator.webdriver) navigator.sendBeacon('/visita', JSON.stringify({ c: location.pathname, o: /^(reload|back_forward)$/.test((performance.getEntriesByType('navigation')[0] || {}).type) ? location.hostname : document.referrer ? new URL(document.referrer).hostname : '' })); } catch (e) { /* contar nunca estraga a página */ }

(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hojeLisboa = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  /* A data escrita num campo como em Portugal («12/12/2026», «1-5-26», «12122026») em «2026-12-12», o que
     o carrinho guarda: '' se não se percebe; null se não existe (31/02). */
  function isoDe(texto) {
    const t = String(texto || '').trim();
    const m = /^(\d{1,2})\s*[/.\-\s]\s*(\d{1,2})\s*[/.\-\s]\s*(\d{4}|\d{2})$/.exec(t) || /^(\d{2})(\d{2})(\d{4})$/.exec(t);
    if (!m) return '';
    const dia = Number(m[1]);
    const mes = Number(m[2]);
    const ano = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    const d = new Date(Date.UTC(ano, mes - 1, dia));
    if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return null;
    return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  }
  const dataCurta = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
  /* O que se guarda de uma data escrita: { iso }, ou { aviso } com a frase que aparece junto do campo. O
     exemplo do aviso é o próximo 12 de dezembro: nunca uma data que já passou. */
  function lerData(texto) {
    const iso = isoDe(texto);
    const hoje = hojeLisboa();
    if (iso === null) return { aviso: 'Essa data não existe.' };
    if (!iso) return { aviso: `Escreva a data assim: 12/12/${Number(hoje.slice(0, 4)) + (hoje.slice(5) > '12-12' ? 1 : 0)}.` };
    if (iso < hoje) return { aviso: 'Essa data já passou.' };
    return { iso };
  }
  window.MimicesDatas = { dataCurta, lerData }; // a data da celebração, no carrinho.js
  const ICONE_PAUSA = '<svg class="icone" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M9 6.5v11M15 6.5v11"/></svg>';
  const ICONE_TOCAR = '<svg class="icone" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8 5.5v13l10.5-6.5L8 5.5Z"/></svg>';

  // ---------------------------------------------------------------- o anel do foco
  // Um toque ou um clique escondem o anel do foco (o CSS, em html[data-entrada="ponteiro"]); uma
  // tecla volta a mostrá-lo, para quem navega pelo teclado.
  const raiz = document.documentElement;
  addEventListener('pointerdown', () => { raiz.dataset.entrada = 'ponteiro'; }, { capture: true, passive: true });
  addEventListener('keydown', (e) => { if (!e.metaKey && !e.ctrlKey) delete raiz.dataset.entrada; }, { capture: true });

  // ---------------------------------------------------------------- a barra ao descer
  // No topo a barra não tem chão; ao descer ganha o vidro fosco e encolhe (site.css). O estado vive
  // na raiz (html[data-rolado]), onde a linha do <head> já o escreveu antes da primeira pintura.
  // Dois limiares (40 a descer, 8 a subir) só contra a tremura de uma página parada na linha: a
  // caixa da barra não muda de altura, por isso encolher não mexe no documento. Uma leitura e no
  // máximo uma escrita por quadro. A animação só se arma depois de a primeira decisão ter pintado
  // (um recarregar a meio da página não desliza sozinho), e desarma-se enquanto se arrasta a janela.
  const topo = $('[data-topo]');
  if (topo) {
    let pedido = false;
    const decidir = () => {
      pedido = false;
      const y = scrollY;
      const agora = raiz.dataset.rolado === 'sim';
      const seguinte = y >= 40 ? true : y <= 8 ? false : agora;
      raiz.dataset.rolado = seguinte ? 'sim' : 'nao';
    };
    addEventListener('scroll', () => { if (!pedido) { pedido = true; requestAnimationFrame(decidir); } }, { passive: true });
    let armar;
    const armarDepois = () => {
      topo.dataset.anim = 'nao';
      clearTimeout(armar);
      requestAnimationFrame(() => requestAnimationFrame(() => { topo.dataset.anim = 'sim'; }));
      armar = setTimeout(() => { topo.dataset.anim = 'sim'; }, 300); // sem quadros num separador escondido
    };
    decidir();
    armarDepois();
    addEventListener('pageshow', () => { decidir(); armarDepois(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) decidir(); });
    let redimensionar;
    addEventListener('resize', () => { topo.dataset.anim = 'nao'; clearTimeout(redimensionar); redimensionar = setTimeout(() => { topo.dataset.anim = 'sim'; }, 250); });
  }

  // ---------------------------------------------------------------- aviso do topo com data
  // O site só muda quando se publica; o aviso «até 15 de dezembro» sai sozinho no dia 16.
  $$('.aviso[data-ate]').forEach((a) => { if (hojeLisboa() > a.dataset.ate) a.hidden = true; });

  // ---------------------------------------------------------------- menu e gaveta do carrinho
  // A página por trás fica trancada pelo CSS (html:has(dialog[open])): derivado do próprio
  // diálogo, nunca de uma classe que se põe e tira (um «close» perdido deixava-a presa).
  const dialogos = $$('dialog');
  dialogos.forEach((d) => {
    if (d.open) d.close(); // o Chrome repõe o «open» ao voltar atrás: abre-se outra vez à mão
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); // clique no fundo
    // por delegação: o conteúdo da gaveta é desenhado depois, pelo carrinho.js
    d.addEventListener('click', (e) => {
      if (e.target.closest('[data-fechar]')) { d.close(); return; }
      const a = e.target.closest('a[href]');
      if (a && !a.target) d.close();
    });
  });
  function abrir(id, origem) {
    const d = document.getElementById(id);
    if (!d || d.open) return;
    d.showModal();
    /* O showModal() põe o foco no primeiro elemento que o aceita (no menu, o logótipo; no carrinho,
       o X), e o Safari do iPhone mostra-o com o anel do foco mesmo depois de um toque («quando abro
       o menu está a ficar com high light no icon», 16 out 2026). O foco vai para o corpo da gaveta
       (tabindex=-1, sem anel): quem usa o teclado continua a entrar nos links com o Tab. */
    const corpo = d.querySelector('.menu__corpo, .gaveta__corpo');
    if (corpo) corpo.focus({ preventScroll: true });
    d._origem = origem || null;
    if (id === 'carrinho' && window.MimicesCarrinho) window.MimicesCarrinho.desenharGaveta();
  }
  dialogos.forEach((d) => d.addEventListener('close', () => { if (d._origem && document.contains(d._origem)) d._origem.focus(); }));
  $$('[data-abrir]').forEach((b) => b.addEventListener('click', (e) => {
    if (b.dataset.abrir === 'carrinho' && document.body.classList.contains('pagina-carrinho')) return; // já está no carrinho
    e.preventDefault();
    abrir(b.dataset.abrir, b);
  }));

  // ---------------------------------------------------------------- vídeos
  // Sem som e em ciclo. Começam sozinhos quando aparecem no ecrã — excepto com «reduzir
  // movimento» ou «poupar dados» (ou se o telemóvel recusar); aí ficam na imagem de capa, com o
  // botão de ver à vista. Tocar no vídeo pára-o.
  const poupar = navigator.connection && navigator.connection.saveData;
  const automatico = !menosMovimento.matches && !poupar;
  $$('[data-video]').forEach((v) => {
    const video = $('video', v);
    const botao = $('[data-video-botao]', v);
    const rotulo = $('.visualmente-escondido', botao);
    let escolhaDaPessoa = false;
    let recusado = false;
    const desenhar = () => {
      const tocar = video.paused;
      botao.setAttribute('aria-pressed', String(!tocar));
      botao.firstElementChild.outerHTML = tocar ? ICONE_TOCAR : ICONE_PAUSA;
      rotulo.textContent = tocar ? 'Ver o vídeo' : 'Parar o vídeo';
      v.classList.toggle('video--parado', tocar && (!automatico || escolhaDaPessoa || recusado));
    };
    const alternar = () => {
      escolhaDaPessoa = true;
      if (video.paused) video.play().catch(() => {}); else video.pause();
    };
    video.addEventListener('play', desenhar);
    video.addEventListener('pause', desenhar);
    botao.addEventListener('click', alternar);
    video.addEventListener('click', alternar);
    if (automatico) {
      new IntersectionObserver((es) => {
        if (escolhaDaPessoa) return;
        if (es[0].isIntersecting) video.play().catch(() => { recusado = true; desenhar(); }); else video.pause();
      }, { threshold: 0.4 }).observe(v);
    }
    desenhar();
  });

  // ---------------------------------------------------------------- o filme da capa
  // O que está na página por defeito é a imagem parada (o primeiro fotograma do filme): sem
  // JavaScript, com «reduzir movimento», a poupar dados, ou com o telemóvel a recusar o vídeo, fica
  // ela. Nada se descarrega até aqui se decidir que o filme pode tocar (o <video> não tem src).
  // Três perguntas, feitas sempre que alguma coisa muda (o ecrã roda, a pessoa muda as definições,
  // a capa sai do ecrã, o separador fica escondido): pode tocar? que corte (alto no telemóvel, largo
  // a partir de 48rem — data-filme-a, a mesma largura do CSS)? está à vista? E um botão de pausa
  // (WCAG 2.2.2: um movimento com mais de 5 segundos tem de se poder parar), que só aparece quando
  // há filme. O filme entra por cima da imagem só no «playing» (um fotograma pintado).
  const filme = $('.capa__filme');
  if (filme && filme.dataset.filmeLargo && filme.dataset.filmeAlto && filme.dataset.filmeA) {
    const botao = $('[data-filme-botao]');
    const largo = window.matchMedia(`(min-width: ${filme.dataset.filmeA})`);
    const poupa = () => { const c = navigator.connection; return !!c && (c.saveData === true || /(^|-)2g$/.test(c.effectiveType || '')); };
    const pode = () => !menosMovimento.matches && !poupa();
    const corte = () => (largo.matches ? filme.dataset.filmeLargo : filme.dataset.filmeAlto);
    let parado = false;      // a pessoa carregou na pausa (ou o telemóvel recusou o arranque)
    let noEcra = true;
    const desenhar = () => {
      if (!botao) return;
      botao.hidden = !pode();
      botao.setAttribute('aria-pressed', String(parado));
      botao.firstElementChild.outerHTML = parado ? ICONE_TOCAR : ICONE_PAUSA;
      $('.visualmente-escondido', botao).textContent = parado ? 'Ver o filme' : 'Parar o filme';
    };
    const acertar = () => {
      desenhar();
      if (!pode()) { delete filme.dataset.aTocar; if (filme.getAttribute('src')) filme.pause(); return; }
      // getAttribute, e não .src (que devolve o endereço absoluto e nunca seria igual): senão o src
      // mudava a cada chamada e o filme recomeçava a descarregar.
      if (filme.getAttribute('src') !== corte()) {
        delete filme.dataset.aTocar;
        filme.muted = true;    // o atributo já o diz; o Safari quer os dois
        filme.setAttribute('src', corte());
      }
      if (parado || !noEcra || document.visibilityState === 'hidden') { filme.pause(); return; }
      // Um arranque recusado (o iPhone em poupança de energia, ou sem «pré-visualizações de vídeo
      // automáticas») é uma resposta: fica a imagem, e o botão passa a «ver o filme» — o toque da
      // pessoa já o deixa arrancar.
      filme.play().catch(() => { parado = true; desenhar(); });
    };
    filme.addEventListener('playing', () => { if (pode()) filme.dataset.aTocar = ''; });
    if (botao) botao.addEventListener('click', () => { parado = !parado; acertar(); });
    largo.addEventListener('change', acertar);
    menosMovimento.addEventListener('change', acertar);
    document.addEventListener('visibilitychange', acertar);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => { noEcra = es.some((e) => e.isIntersecting); acertar(); }).observe(filme.closest('.capa') || filme);
    }
    acertar();
  }

  // ---------------------------------------------------------------- loja: a categoria aberta à vista
  // No telemóvel a fila das categorias desliza: a categoria aberta fica centrada, sem mexer na página.
  const fila = $('.chips ul');
  const aberta = fila && $('[aria-current]', fila);
  if (aberta) {
    const centrar = () => {
      if (fila.scrollWidth <= fila.clientWidth) return;
      const li = aberta.parentElement;
      fila.scrollLeft = li.offsetLeft - (fila.clientWidth - li.offsetWidth) / 2;
    };
    centrar();
    if (document.fonts) document.fonts.ready.then(centrar);
  }

  // ---------------------------------------------------------------- galeria da ficha
  $$('[data-galeria]').forEach((g) => {
    const pista = $('.galeria__pista', g);
    const minis = $$('[data-foto]', g);
    if (!minis.length) return;
    minis.forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.foto);
      pista.scrollTo({ left: i * pista.clientWidth, behavior: menosMovimento.matches ? 'auto' : 'smooth' });
    }));
    pista.addEventListener('scroll', () => {
      const i = Math.round(pista.scrollLeft / pista.clientWidth);
      minis.forEach((b, n) => (n === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    }, { passive: true });
  });

  // ---------------------------------------------------------------- quantidades (+ / −)
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mais], [data-menos]');
    if (!b) return;
    const q = b.closest('[data-quantidade]');
    if (!q || q.hasAttribute('data-linha')) return; // as do carrinho são do carrinho.js
    const input = $('input', q);
    const minimo = Number(input.min) || 1;
    const n = Math.min(999, Math.max(minimo, (parseInt(input.value, 10) || minimo) + (b.hasAttribute('data-mais') ? 1 : -1)));
    input.value = n;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

  // ---------------------------------------------------------------- o tom de linho escolhido
  // O nome do tom aparece ao lado de «Tom de linho» quando se escolhe uma amostra (as amostras são
  // só cor: o nome lê-se aqui, numa dica ao passar o rato, e o leitor de ecrã ouve-o na própria
  // amostra). A dica fecha-se com Esc sem mexer no rato nem no foco (WCAG 1.4.13) e volta na
  // amostra seguinte.
  $$('[data-cores]').forEach((f) => {
    const nome = $('[data-cor-nome]', f);
    const mostrar = () => {
      const r = $('input[name="cor"]:checked', f);
      nome.textContent = r ? `· ${r.value} ${r.dataset.nome}` : '';
    };
    f.addEventListener('change', mostrar);
    mostrar();
    let sobre = null;
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') f.classList.add('cores--sem-dica'); });
    f.addEventListener('pointerover', (e) => {
      const c = e.target.closest('.cor');
      if (c !== sobre) { sobre = c; f.classList.remove('cores--sem-dica'); }
    });
    f.addEventListener('focusin', () => f.classList.remove('cores--sem-dica'));
  });

  // ---------------------------------------------------------------- a data
  // A da peça e a da celebração: um campo de texto dd/mm/aaaa, para a data aparecer como em Portugal
  // seja qual for a língua do browser. O calendário é o do telemóvel ou do computador: o <input
  // type="date"> invisível por cima do ícone, sem os dias que já passaram.
  $$('[data-data]').forEach((caixa) => {
    const texto = $('input[type="text"]', caixa);
    const calendario = $('input[type="date"]', caixa);
    // a barra entra sozinha depois do dia e do mês (só a escrever no fim): no telemóvel, o teclado é só de números
    texto.addEventListener('input', (e) => {
      if (e.inputType !== 'insertText' || texto.selectionStart !== texto.value.length) return;
      let v = texto.value.replace(/\/{2,}/g, '/');
      if (/^\d{2}$|^\d{1,2}\/\d{2}$/.test(v)) v += '/';
      if (v !== texto.value) texto.value = v;
    });
    texto.addEventListener('blur', () => { const iso = isoDe(texto.value); if (iso) texto.value = dataCurta(iso); });
    // o calendário abre no dia escrito
    const preparar = () => { calendario.min = hojeLisboa(); calendario.value = isoDe(texto.value) || ''; };
    preparar();
    calendario.addEventListener('pointerdown', (e) => {
      preparar();
      // sem showPicker, o rato só punha o cursor no campo invisível: vai para o de texto
      if (typeof calendario.showPicker !== 'function' && e.pointerType === 'mouse') { e.preventDefault(); texto.focus(); }
    });
    calendario.addEventListener('focus', preparar);
    calendario.addEventListener('click', () => {
      if (typeof calendario.showPicker === 'function') { try { calendario.showPicker(); } catch (_) { /* o browser abre-o sozinho */ } }
    });
    const escolhida = () => {
      if (!calendario.value) return;
      texto.value = dataCurta(calendario.value);
      texto.dispatchEvent(new Event('input', { bubbles: true }));
    };
    calendario.addEventListener('input', escolhida);
    calendario.addEventListener('change', escolhida);
  });

  // ---------------------------------------------------------------- juntar ao carrinho
  $$('form[data-comprar]').forEach((form) => {
    const slug = form.dataset.comprar;
    const minimo = Number(form.dataset.minimo) || 1;
    const erro = $('[data-erro]', form);
    const total = $('[data-total]', form);
    const escolhas = () => $$('[data-escolha]', form).map((f) => Number(($('input:checked', f) || {}).value || 0));
    const quantidade = () => Math.min(999, Math.max(minimo, parseInt(form.elements.quantidade.value, 10) || minimo));
    const mostrarTotal = async () => {
      if (!window.MimicesCarrinho) return;
      const t = await window.MimicesCarrinho.totalDe({ produto: slug, opcoes: escolhas(), qtd: quantidade() });
      total.textContent = t ? `Total: ${t}` : '';
    };
    form.addEventListener('input', mostrarTotal);
    form.addEventListener('change', mostrarTotal);
    mostrarTotal();
    /* O aviso das peças personalizadas aparece quando se escreve um nome, uma data ou uma frase (o Renato,
       8 nov 2026); o carrinho volta a dizê-lo antes do botão. */
    const avisoPers = $('[data-aviso-ao-escrever]', form);
    const pintarAviso = () => { if (avisoPers) avisoPers.hidden = !$$('.personaliza [name]', form).some((c) => String(c.value || '').trim() !== ''); }; // o calendário da data não tem nome
    form.addEventListener('input', pintarAviso);
    form.addEventListener('change', pintarAviso);
    pintarAviso();
    /* A frase do erro aparece junto ao campo que falta (o tom, uma escolha, o nome…): por baixo do
       botão ficava fora do ecrã, porque a página salta para o campo. */
    const errar = (campo, texto) => {
      erro.textContent = texto;
      const sitio = campo && campo.closest('.campo');
      if (sitio) sitio.append(erro);
      erro.hidden = false;
      if (campo) { campo.setAttribute('aria-invalid', 'true'); campo.focus(); }
    };
    form.addEventListener('input', (e) => { if (e.target.hasAttribute('aria-invalid')) e.target.removeAttribute('aria-invalid'); erro.hidden = true; });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      erro.hidden = true;
      $$('[aria-invalid]', form).forEach((i) => i.removeAttribute('aria-invalid'));
      const cores = $('[data-cores]', form);
      const cor = cores ? $('input[name="cor"]:checked', cores) : null;
      if (cores && !cor) { errar($('input[name="cor"]', cores), 'Escolha o tom de linho.'); return; }
      for (const f of $$('[data-escolha]', form)) {
        if (!$('input:checked', f)) { errar($('input', f), `Falta escolher: ${$('legend', f).textContent.trim()}.`); return; }
      }
      const pers = {};
      for (const k of ['nome', 'data', 'frase']) {
        const i = form.elements[k];
        if (!i) continue;
        let v = i.value.trim();
        if (i.required && !v) { errar(i, k === 'data' ? 'Escolha a data que vai na peça.' : `Escreva o ${$(`label[for="${i.id}"]`, form).textContent.trim().toLowerCase()} como quer que fique na peça.`); return; }
        // a data escreve-se dd/mm/aaaa e guarda-se aaaa-mm-dd (a mensagem diz «12 de dezembro de 2026»)
        if (k === 'data' && v) {
          const data = lerData(v);
          if (data.aviso) { errar(i, data.aviso); return; }
          v = data.iso;
        }
        if (v) pers[k] = v;
      }
      const q = quantidade();
      if ((parseInt(form.elements.quantidade.value, 10) || 0) < minimo) form.elements.quantidade.value = minimo;
      await window.MimicesCarrinho.juntar({ produto: slug, cor: cor ? Number(cor.value) : null, opcoes: escolhas(), pers, qtd: q });
      for (const k of ['nome', 'data', 'frase']) if (form.elements[k]) form.elements[k].value = '';
      pintarAviso();
      form.elements.quantidade.value = minimo;
      mostrarTotal();
      abrir('carrinho', $('button[type="submit"]', form));
    });
  });
})();

/* ——— assinatura-r-digital 1.3.1: vem de ~/Websites/_ferramentas/assinatura-r-digital; atualiza-se com o instalar.mjs de lá ——— */
/* No iPhone, por trás da barra do Safari via-se a cor da página, e a faixa parecia cortada. O Safari pinta essa zona com a cor do que estiver fixo no
   fundo do ecrã, mas não a lê enquanto a página ressalta no fim: por isso a cor entra mal o rodapé lá chega, numa tira de 12 px, e já está certa quando
   a faixa aparece. Por baixo da faixa vai mais um bocado da mesma cor, que só se vê no ressalto. Noutros programas do iPhone, sem essa zona, a tira só
   entra quando a faixa a tapa. O fundo da página não se muda, porque o Safari usa-o também na faixa da hora. Num rodapé em cartão não faz nada.
   Em todos os aparelhos, o <html> tem a classe assinatura-rd-rodape enquanto o rodapé está no ecrã, e assinatura-rd-vista enquanto está a faixa: com a
   primeira sai a barra de compra, com a segunda desviam-se os botões. O ponto e vírgula do princípio separa-o do que o site tiver antes. */
;(function () {
  var html = document.documentElement, faixa = document.querySelector('.assinatura-rd'), rodape, cedo, tira, cauda, fechada = false, posta = false, pressa = 0, toques, dedo, onde = 0, quando = 0, impulso = 0, largou = 0, calma;
  if (!faixa || !window.IntersectionObserver) return;
  rodape = faixa.closest('footer') || faixa;
  function diz(quem, classe) { new IntersectionObserver(function (es) { html.classList.toggle(classe, es[es.length - 1].isIntersecting); }).observe(quem); }
  diz(rodape, 'assinatura-rd-rodape'); diz(faixa, 'assinatura-rd-vista');
  if (!window.CSS || !CSS.supports('-webkit-touch-callout', 'none')) return;
  cedo = /iPhone.+Version\/(2[6-9]|[3-9]\d)\./.test(navigator.userAgent); // o Safari com a barra por cima da página: desde o iOS 26
  // a cor da faixa tal como se vê: o véu dela por cima do que tiver atrás
  function cor() {
    var soma = [0, 0, 0], falta = 1, e, c, n, k, i;
    for (e = faixa; falta > .001; e = e && e.parentElement) {
      c = e ? getComputedStyle(e).backgroundColor : 'rgb(255, 255, 255)';
      n = (c.match(/[\d.]+(?:e-?\d+)?/g) || []).map(Number); k = /^rgb/.test(c) ? 1 : /^color\(srgb /.test(c) ? 255 : 0;
      if (!k || n.length < 3) return '';
      if (n.length < 4) n[3] = 1;
      for (i = 0; i < 3; i++) soma[i] += n[i] * k * n[3] * falta;
      falta *= 1 - n[3];
    }
    return 'rgb(' + soma.map(Math.round).join(', ') + ')';
  }
  // entra na página e sai dela (display), e não só da vista: o Safari só torna a ler quando uma peça fixa entra ou sai
  function por(c) { tira.style.backgroundColor = c; tira.style.display = c ? 'block' : 'none'; }
  function ver() {
    // a faixa tem de fechar a página, de lado a lado. No Safari a tira entra já com 48 px de rodapé: com menos, via-se por baixo dos cantos redondos
    var f = faixa.getBoundingClientRect(), chao = rodape.getBoundingClientRect().top, c,
      fecha = f.bottom + scrollY >= html.scrollHeight - 1 && f.width >= html.clientWidth - 1,
      quer = fecha && (posta && pressa > 0 || (cedo ? chao - pressa * 120 : f.top) <= innerHeight - (cedo ? 48 : 12) + .5); // depois de entrar, fica enquanto a página descer: há notícias mal medidas, e a cor piscava
    if (fecha === fechada && quer === posta) return;
    c = fecha ? cor() : '';
    cauda.style.color = c; cauda.style.display = c ? 'block' : 'none'; // a cauda está sempre posta: a meio de um impulso, o Safari já não a mostrava a tempo
    if (quer !== posta) {
      html.classList.toggle('assinatura-rd-rodape', quer || chao < innerHeight); // já, e não quando o observador avisar: a barra de compra tem de largar o sítio antes de o Safari ler
      por(quer ? c : '');
    }
    fechada = fecha; posta = quer;
  }
  function peca(nome) { var e = document.createElement('i'); e.className = 'assinatura-rd__' + nome; e.setAttribute('aria-hidden', 'true'); return faixa.appendChild(e); }
  tira = peca('tira'); cauda = peca('cauda'); por(''); cauda.style.display = 'none';
  new IntersectionObserver(ver, { threshold: [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1] }).observe(rodape);
  addEventListener('resize', ver);
  // Enquanto encolhe a barra dele, o Safari só diz por onde vai a página de 100 em 100 ms. Num rodapé curto, com um impulso forte, a primeira notícia já
  // vinha do ressalto, tarde demais para ele ler. Por isso conta-se com a pressa do dedo, em px por ms: se o rodapé lá chega antes da notícia seguinte,
  // a cor entra já. Se afinal a página parar antes, sai. Logo depois de levantar o dedo vale a pressa dele: as primeiras notícias ainda vêm atrasadas
  function corre(v) { pressa = Math.max(0, Math.min(v, 12)); ver(); clearTimeout(calma); calma = setTimeout(function () { pressa = 0; if (!toques) dedo = false; ver(); }, 200); }
  addEventListener('scroll', function () {
    var t = performance.now(), v = (scrollY - onde) / Math.max(16, Math.min(t - quando, 100));
    onde = scrollY; quando = t;
    if (dedo && v) corre(t - largou < 200 ? Math.max(v, impulso) : v); else ver();
  }, { passive: true });
  if (cedo) ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (nome, i) {
    addEventListener(nome, function (e) {
      var a;
      if (i < 1) { toques = []; dedo = true; impulso = 0; }
      if (i < 2) { toques = (toques || []).concat([[e.timeStamp, e.touches[0].screenY]]).slice(-4); return; }
      a = toques; toques = null; largou = performance.now();
      if (i < 3 && a && a[1]) impulso = (a[0][1] - a[a.length - 1][1]) / Math.max(16, e.timeStamp - a[0][0]);
      dedo = impulso > .3; // um toque num link não é impulso: o salto que se segue é da própria página
      if (dedo) corre(impulso);
    }, { passive: true });
  });
  // acabou de sair o que estava fixo por cima (a barra de compra, o aviso dos cookies): a tira torna a entrar, para o Safari a ler
  addEventListener('transitionend', function (e) {
    if (posta && e.target.nodeType === 1 && getComputedStyle(e.target).position === 'fixed') { por(''); tira.getBoundingClientRect(); por(cor()); }
  });
})();
/* ——— fim da assinatura-r-digital ——— */
