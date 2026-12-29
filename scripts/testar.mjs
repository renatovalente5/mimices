#!/usr/bin/env node
// Testes do gerador da Mimices (Node 22, sem dependências nem browser).
//
//   node scripts/testar.mjs          (precisa da cache das imagens: python3 scripts/imagens.py)
//
// Cada construção faz-se com o --conteudo= e o --saida= do gerador, numa pasta temporária, a partir de
// uma cópia do content/ e com a cache das imagens (--sem-imagens): nunca se mexe no content/ nem no
// _site/. O CONTEÚDO É DA SUSANA, QUE O MUDA NO PAINEL: os testes não afirmam o que o content/ diz hoje;
// cada um põe na sua cópia os dados de que precisa (e as páginas de ensaio são só dele).
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { esc } from '../src/templates/util.mjs';
import { conferirAssinatura } from '../src/assinatura-r-digital.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const comeco = Date.now();
let passaram = 0;
let falharam = 0;
function teste(nome, fn) {
  try {
    fn();
    passaram++;
    console.log(`  ✓ ${nome}`);
  } catch (e) {
    falharam++;
    process.exitCode = 1;
    console.error(`  ✗ ${nome}\n${e.stack}`);
  }
}

if (!fs.existsSync(path.join(RAIZ, '.cache/imagens/manifesto.json'))) {
  console.error('  ✗ Faltam as imagens (.cache/imagens): corra primeiro «python3 scripts/imagens.py».');
  process.exit(1);
}
const temporaria = fs.mkdtempSync(path.join(os.tmpdir(), 'mimices-teste-'));
process.on('exit', () => fs.rmSync(temporaria, { recursive: true, force: true }));

/* Uma cópia do content/ (o media/, os modelos e a cache das imagens são sempre os do repositório). */
function conteudo(nome) {
  const destino = path.join(temporaria, nome, 'content');
  fs.cpSync(path.join(RAIZ, 'content'), destino, { recursive: true });
  return destino;
}
/* O gerador sobre essa cópia, para o _site/ ao lado dela. Sem o GITHUB_ACTIONS: as anotações ::error
   das construções que param de propósito não podem chegar ao painel. */
function construir(dir, args = []) {
  const saida = path.join(path.dirname(dir), '_site');
  const r = spawnSync(process.execPath, ['scripts/build.mjs', '--sem-imagens', `--conteudo=${dir}`, `--saida=${saida}`, ...args], { cwd: RAIZ, encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: '' } });
  return { saida, codigo: r.status, texto: `${r.stdout}\n${r.stderr}` };
}
function json(dir, rel, mudar) {
  const f = path.join(dir, rel);
  const dados = JSON.parse(fs.readFileSync(f, 'utf8'));
  mudar(dados);
  fs.writeFileSync(f, `${JSON.stringify(dados, null, 2)}\n`);
}

/* Os parágrafos partidos no <main> de uma página: o texto que fica solto onde entra o Markdown das
   páginas de texto (o artigo, a introdução, os passos, os cartões e as respostas), fora de um <p>, de um
   título ou de uma lista (um parágrafo que perdeu o <p> e se cola ao de baixo), e um bloco dentro de um
   <p> (o browser fecha o <p> antes dele). → as descrições */
const DO_MARKDOWN = /(^|\s)(texto|texto__intro|passo__texto|nota-cartao|pergunta__resposta)(\s|$)/;
const BLOCOS = new Set(['article', 'aside', 'blockquote', 'details', 'div', 'dl', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'nav', 'ol', 'p', 'pre', 'section', 'table', 'ul']);
const COM_TEXTO = new Set([...BLOCOS, 'li', 'dd', 'dt', 'td', 'th', 'caption', 'figcaption', 'summary', 'legend', 'label', 'button']);
const VAZIOS = new Set(['area', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
function paragrafosPartidos(html) {
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(/<!--[\s\S]*?-->|<(svg|script|style|template)\b[\s\S]*?<\/\1>/g, '');
  const pilha = [];
  const out = [];
  for (const [, fecho, etiqueta, atributos, texto] of main.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g)) {
    if (texto !== undefined) {
      if (!texto.trim()) continue;
      for (let i = pilha.length - 1; i >= 0; i--) {
        if (/^(a|button)$/.test(pilha[i].nome) && pilha[i].classe) break; // um botão ou uma ligação dos modelos
        if (COM_TEXTO.has(pilha[i].nome)) {
          if (DO_MARKDOWN.test(pilha[i].classe)) out.push(`texto fora de um parágrafo: «${texto.trim().slice(0, 60)}»`);
          break;
        }
      }
      continue;
    }
    const nome = etiqueta.toLowerCase();
    if (fecho) {
      const i = pilha.map((x) => x.nome).lastIndexOf(nome);
      if (i >= 0) pilha.length = i;
      continue;
    }
    if (BLOCOS.has(nome) && pilha.some((x) => x.nome === 'p')) out.push(`<${nome}> dentro de um <p>`);
    if (!VAZIOS.has(nome) && !atributos.endsWith('/')) pilha.push({ nome, classe: /\sclass="([^"]*)"/.exec(atributos)?.[1] || '' });
  }
  return out;
}

// ---------------------------------------------------------------- páginas de texto
console.log('páginas de texto (content/paginas, com os marcadores {{…}})');
const PRAZO = 'Entre duas e três semanas, depois de confirmada a encomenda.';
const PAGAMENTO = 'MB WAY ou transferência bancária.';

teste('um parágrafo que é só um marcador fica num <p> (os portes, a identificação, o pagamento e o prazo por dizer…) e os de bloco não (os botões, o quadro, a lista, os parágrafos da privacidade, a figura)', () => {
  const dir = conteudo('marcadores-sozinhos');
  const pagina = path.join(dir, 'paginas/ensaio-marcadores.md');
  // os marcadores que existem, pelo próprio gerador (um marcador que não existe pára-o e diz quais há)
  fs.writeFileSync(pagina, 'titulo: Ensaio dos marcadores\n---\n{{ensaio.inexistente}}\n');
  const lista = construir(dir);
  const marcadores = /o marcador «\{\{ensaio\.inexistente\}\}» não existe \(existem: ([^)]+)\)/.exec(lista.texto)?.[1].split(', ') || [];
  assert.ok(lista.codigo !== 0 && marcadores.includes('portes') && marcadores.includes('avisoGarantia'), `o gerador não disse os marcadores que existem:\n${lista.texto}`);
  // uma página só dos testes (as de content/paginas são do Renato), com cada marcador sozinho num parágrafo
  fs.writeFileSync(pagina, `titulo: Ensaio dos marcadores\n---\n${marcadores.map((m) => `## Ensaio ${m}\n\n{{${m}}}\n`).join('\n')}`);
  const paginas = fs.readdirSync(path.join(dir, 'paginas')).filter((f) => f.endsWith('.md')).map((f) => `${f.slice(0, -3)}/index.html`);
  // com o prazo e o pagamento por dizer (os «[por confirmar: …]») e com eles ditos
  for (const [quando, prazo, pagamento] of [['por dizer', '', ''], ['ditos', PRAZO, PAGAMENTO]]) {
    json(dir, 'site.json', (s) => { Object.assign(s.entrega, { prazo, pagamento }); });
    const r = construir(dir);
    assert.equal(r.codigo, 0, `prazo e pagamento ${quando}: não construiu\n${r.texto}`);
    const ensaio = fs.readFileSync(path.join(r.saida, 'ensaio-marcadores/index.html'), 'utf8');
    assert.ok(ensaio.includes('<p>Enviamos por CTT Expresso.'), `prazo e pagamento ${quando}: os portes sozinhos não ficaram num <p>`);
    if (pagamento) {
      for (const t of [PAGAMENTO, PRAZO]) assert.ok(ensaio.includes(`<p>${esc(t)}</p>`), `«${t}» sozinho não ficou num <p>`);
    } else {
      assert.ok(ensaio.includes('<p><mark class="por-confirmar">[por confirmar: as formas de pagamento'), 'o pagamento por dizer, sozinho, não ficou num <p>');
    }
    for (const rel of paginas) assert.deepEqual(paragrafosPartidos(fs.readFileSync(path.join(r.saida, rel), 'utf8')), [], `prazo e pagamento ${quando}: ${rel}`);
  }
});

/* (22 nov 2026, o Renato) A livre resolução diz o prazo e onde estão as condições, sem empurrar o cliente
   para desistir: nada de «sem dar justificação», «sem indicar o motivo», «basta dizer-nos» nem «veja como».
   O «sem demora injustificada» (o dever de quem devolve) é legítimo. */
teste('a desistência sem frases que empurram o cliente para desistir (desistir, termos e perguntas frequentes)', () => {
  const dir = conteudo('desistencia');
  // (o prazo, o pagamento e o levantamento entram nestas páginas, e são o que a Susana lá escrever)
  json(dir, 'site.json', (s) => { Object.assign(s.entrega, { prazo: PRAZO, pagamento: PAGAMENTO, levantamento: '' }); s.empresa.iva = ''; });
  const r = construir(dir);
  assert.equal(r.codigo, 0, `não construiu\n${r.texto}`);
  const main = (rel) => {
    const html = fs.readFileSync(path.join(r.saida, rel, 'index.html'), 'utf8');
    return html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  };
  for (const rel of ['desistir', 'termos-e-condicoes', 'perguntas-frequentes']) {
    assert.doesNotMatch(main(rel), /(?<!in)justifica|motivo|basta|vê como|veja como/i, `${rel}: uma frase que empurra para desistir`);
  }
  for (const rel of ['desistir', 'termos-e-condicoes']) assert.match(main(rel), /14 dias/, `${rel}: sem os 14 dias`);
  assert.match(main('termos-e-condicoes'), /Para desistir, diga-nos pelo WhatsApp, por email/);
});

/* (29 dez 2026, o Renato) O separador e o ecrã do iPhone levam só o símbolo do logótipo (o laço):
   o logótipo inteiro não se lê a 16 px. O resumo no nome, senão quem já cá esteve fica cerca de uma semana com
   o antigo; e o do iPhone sem transparência, que ele pinta de preto. */
teste('os ícones do separador e do iPhone são os de media/marca, com o resumo no nome', () => {
  const r = construir(conteudo('icones'));
  assert.equal(r.codigo, 0, `não construiu\n${r.texto}`);
  const html = fs.readFileSync(path.join(r.saida, 'index.html'), 'utf8');
  for (const [k, liga] of [[32, 'rel="icon" type="image/png" sizes="32x32"'], [48, 'rel="icon" type="image/png" sizes="48x48"'], ['apple', 'rel="apple-touch-icon"']]) {
    const feito = fs.readFileSync(path.join(RAIZ, `media/marca/icone-${k}.png`));
    const nome = `icone-${crypto.createHash('sha256').update(feito).digest('hex').slice(0, 10)}-${k}.png`;
    assert.ok(html.includes(`<link ${liga} href="/assets/img/${nome}">`), `a página não pede o media/marca/icone-${k}.png`);
    assert.ok(feito.equals(fs.readFileSync(path.join(r.saida, 'assets/img', nome))), `${nome}: não é o de media/marca`);
    if (k === 'apple') assert.equal(feito[25] & 4, 0, 'o ícone do iPhone tem transparência');
  }
});

teste('as frases nossas não prometem o que não se faz: a confirmação fica na conversa, com a ligação para as condições; a privacidade não nega as fotografias de peças com nomes; e a touca e a coroa dizem «Vendido por» até se saber quem as faz', () => {
  const dir = conteudo('promessas');
  const foto = Object.keys(JSON.parse(fs.readFileSync(path.join(dir, 'fotos.json'), 'utf8'))).find((f) => fs.existsSync(path.join(RAIZ, 'media/fotos', `${f}.jpg`)));
  const cat = JSON.parse(fs.readFileSync(path.join(dir, 'categorias.json'), 'utf8'))[0].slug;
  const FAB = { nome: 'Oficina de Ensaio, Lda.', morada: 'Rua de Ensaio, 1, 1000-001 Lisboa', email: 'oficina@exemplo.pt' };
  const peca = (slug, mais = {}) => fs.writeFileSync(path.join(dir, 'produtos', `${slug}.json`), `${JSON.stringify({ nome: `Peça ${slug}`, categoria: cat, resumo: 'Uma peça de ensaio.', descricao: 'Só dos testes.', preco: 5, fotos: [foto], ...mais }, null, 2)}\n`);
  peca('touca-de-batismo'); peca('coroa-de-flores', { fabricante: FAB }); peca('ensaio-vela');
  const r = construir(dir);
  assert.equal(r.codigo, 0, `não construiu\n${r.texto}`);
  const html = (rel) => fs.readFileSync(path.join(r.saida, rel, 'index.html'), 'utf8');
  assert.doesNotMatch(html('termos-e-condicoes'), /confirmação por email/);
  assert.match(html('termos-e-condicoes'), /a ligação para estas condições ficam na conversa: guarde-a/);
  assert.doesNotMatch(html('politica-de-privacidade'), /não publicamos dados pessoais de clientes/);
  assert.match(fs.readFileSync(path.join(RAIZ, 'src/scripts/carrinho.js'), 'utf8'), /linhas\.push\(`Condições: \$\{new URL\('termos-e-condicoes\/'/);
  assert.match(html('produtos/touca-de-batismo'), /<strong>Vendido por:<\/strong>/);
  assert.doesNotMatch(html('produtos/touca-de-batismo'), /Feito à mão pela/);
  assert.match(html('produtos/coroa-de-flores'), /<strong>Feito por:<\/strong> Oficina de Ensaio/);
  assert.match(html('produtos/ensaio-vela'), /<strong>Feito por:<\/strong>/);
});

// ---------------------------------------------------------------- o que se muda no painel
console.log('o que a Susana escreve, esconde e deixa vazio no painel');
const ler = (r, rel) => fs.readFileSync(path.join(r.saida, rel, 'index.html'), 'utf8');
/* O conteúdo de que estes testes precisam: três artigos no site, com nome, preço e fotografia, na mesma categoria. → { dir, cat, slugs } */
function comArtigos(nome) {
  const dir = conteudo(nome);
  const cat = JSON.parse(fs.readFileSync(path.join(dir, 'categorias.json'), 'utf8'))[0].slug;
  const foto = Object.keys(JSON.parse(fs.readFileSync(path.join(dir, 'fotos.json'), 'utf8'))).find((f) => fs.existsSync(path.join(RAIZ, 'media/fotos', `${f}.jpg`)));
  const slugs = ['ensaio-um', 'ensaio-dois', 'ensaio-tres'];
  for (const s of slugs) fs.writeFileSync(path.join(dir, 'produtos', `${s}.json`), `${JSON.stringify({ nome: `Peça de ${s}`, categoria: cat, resumo: 'Uma peça de ensaio.', descricao: 'Só dos testes.', preco: 5, fotos: [foto] }, null, 2)}\n`);
  json(dir, 'site.json', (s) => { Object.assign(s.entrega, { prazo: PRAZO, pagamento: PAGAMENTO }); });
  return { dir, cat, slugs };
}

teste('uma ligação para um artigo que saiu do site (numa descrição, numa categoria, no aviso do topo, no botão da capa, numa página de texto, no prazo, no pagamento, no levantamento e no IVA) deixa só as palavras, e não pára a publicação; um «{{», um «NaN» e um «## Carrinho» dela também não', () => {
  const { dir, cat, slugs: [UM, DOIS] } = comArtigos('ligacoes');
  const texto = `Veja [a que saiu](/produtos/${DOIS}/), [a que nunca houve](/nada/) e [a loja](/loja/).`;
  json(dir, `produtos/${DOIS}.json`, (a) => { a.publicado = false; });
  json(dir, `produtos/${UM}.json`, (a) => { a.nome = 'Boneca NaNa'; a.descricao = `${texto}\n\n## Carrinho\n\nUma chaveta {{ sozinha, e {{nome}}.`; });
  json(dir, 'categorias.json', (c) => { c[0].resumo = texto; });
  const comSinais = (n) => `${n}: ${texto} Feito & entregue com "amor" <3.`;
  json(dir, 'site.json', (s) => {
    s.aviso = { texto: 'Aviso de ensaio', ate: '', ligacao: `/produtos/${DOIS}/` };
    Object.assign(s.entrega, { prazo: comSinais('Prazo'), pagamento: comSinais('Pagamento'), levantamento: comSinais('Levantamento') }); s.empresa.iva = comSinais('IVA');
  });
  json(dir, 'inicio.json', (h) => { h.capa.ligacao = `/produtos/${DOIS}/`; });
  fs.appendFileSync(path.join(dir, 'paginas/garantia.md'), `\n\nVeja [esta peça](/produtos/${DOIS}/).\n`);
  const r = construir(dir);
  assert.equal(r.codigo, 0, `não construiu\n${r.texto}`);
  const ficha = ler(r, `produtos/${UM}`);
  for (const [onde, html] of [['a ficha', ficha], ['a categoria', ler(r, `loja/${cat}`)]]) assert.ok(html.includes('Veja a que saiu, a que nunca houve e <a href="/loja/">a loja</a>.'), `${onde}: as ligações`);
  const ids = [...ficha.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], 'um id repetido na ficha');
  const inicio = ler(r, '');
  assert.match(inicio, /<div class="aviso"><p>Aviso de ensaio<\/p><\/div>/);
  assert.match(inicio, /<a class="[^"]*capa__botao" href="\/loja\/">/);
  assert.ok(ler(r, 'garantia').includes('Veja esta peça.'), 'a página de texto');
  for (const [rel, nomes] of [['como-encomendar', ['Prazo', 'Pagamento', 'Levantamento']], ['termos-e-condicoes', ['Prazo', 'Pagamento', 'IVA']]]) for (const n of nomes) assert.ok(ler(r, rel).includes(`${n}: Veja a que saiu, a que nunca houve e <a href="/loja/">a loja</a>. Feito &amp; entregue com &quot;amor&quot; &lt;3.`), `${rel}: ${n}, e os sinais escapados uma vez`);
  // numa página do Renato, um endereço que nunca houve continua a parar a construção
  fs.appendFileSync(path.join(dir, 'paginas/garantia.md'), '\n\n[Nada](/nada/)\n');
  const mau = construir(dir);
  assert.ok(mau.codigo !== 0 && /garantia\/index\.html: ligação partida: \/nada\//.test(mau.texto), `não parou\n${mau.texto}`);
});

teste('o que fica vazio não deixa um sítio vazio, nem pára a publicação: o telefone, os portes de uma zona, o levantamento, a frase do rodapé, as redes e uma categoria sem artigos (que sai também do Google); e um artigo sozinho não promete outros', () => {
  const { dir, cat, slugs: [UM, ...outros] } = comArtigos('vazios');
  for (const f of fs.readdirSync(path.join(dir, 'produtos'))) if (f !== `${UM}.json`) json(dir, `produtos/${f}`, (a) => { a.publicado = false; });
  assert.equal(outros.length, 2);
  json(dir, 'site.json', (s) => { s.assinatura = ''; s.entrega.levantamento = ''; s.entrega.portes = { continente: 4.8, ilhas: null, gratisAPartirDe: null }; Object.assign(s.contactos, { telefone: '', instagram: '', facebook: '' }); });
  const r = construir(dir, ['--producao']);
  assert.equal(r.codigo, 0, `não construiu\n${r.texto}`);
  assert.doesNotMatch(ler(r, 'como-encomendar'), /<h2[^>]*>Levantamento<\/h2>/);
  assert.match(ler(r, 'como-encomendar'), /<h2[^>]*>Pagamento<\/h2>/);
  const termos = ler(r, 'termos-e-condicoes');
  assert.match(termos, /<p>Contactos: <a href="mailto:[^"]*">[^<]*<\/a> · <a href="https:\/\/wa\.me\/\d+">WhatsApp<\/a>\.<\/p>/);
  assert.ok(termos.includes('Portugal Continental: 4,80\u00a0€; Madeira e Açores: a confirmar.'), 'os portes por dizer');
  const inicio = ler(r, '');
  assert.ok(!inicio.includes('rodape__frase') && !inicio.includes('class="redes'), 'o rodapé tem um sítio vazio');
  assert.deepEqual(conferirAssinatura(inicio), []);
  assert.ok(!ler(r, `produtos/${UM}`).includes('class="relacionados"'), '«Também lhe pode interessar» sem nada');
  const vazia = JSON.parse(fs.readFileSync(path.join(dir, 'categorias.json'), 'utf8')).map((c) => c.slug).find((s) => s !== cat);
  if (vazia) {
    const html = ler(r, `loja/${vazia}`);
    assert.match(html, /<p class="loja__vazia">De momento não temos artigos aqui\. <a href="\/loja\/">Ver toda a loja<\/a><\/p>/);
    assert.ok(html.includes('<meta name="robots" content="noindex">') && !fs.readFileSync(path.join(r.saida, 'sitemap.xml'), 'utf8').includes(`/loja/${vazia}/`), 'a categoria vazia está no Google');
    assert.ok(!inicio.includes(`/loja/${vazia}/"`), 'uma ligação para a categoria vazia');
  }
});

teste('os tons de linho que há, ditos em todo o lado: um a mais, e um só', () => {
  const { dir, slugs: [UM] } = comArtigos('tons');
  json(dir, `produtos/${UM}.json`, (a) => { a.cores = true; });
  for (const [quantos, titulo, ajuda, pergunta] of [[15, 'Quinze tons para os laços', 'Ver os 15 tons com o nome', 'Temos quinze tons,'], [1, 'Um tom para os laços', 'Ver o tom com o nome', 'Temos um tom,']]) {
    json(dir, 'site.json', (s) => { s.cores = Array.from({ length: quantos }, (_, i) => ({ numero: i + 1, nome: `Tom ${i + 1}`, hex: '#C8B6D9' })); s.sugestoesCores = []; });
    const r = construir(dir);
    assert.equal(r.codigo, 0, `${quantos}: não construiu\n${r.texto}`);
    for (const [rel, frase] of [['tons-de-linho', titulo], [`produtos/${UM}`, ajuda], ['perguntas-frequentes', pergunta]]) assert.ok(ler(r, rel).includes(frase), `${quantos}: ${rel} não diz «${frase}»`);
  }
});

const segundos = ((Date.now() - comeco) / 1000).toFixed(1);
console.log(`\n${falharam ? `${falharam} ${falharam === 1 ? 'teste falhou' : 'testes falharam'} (${passaram} passaram, ${segundos} s).` : `${passaram} ${passaram === 1 ? 'teste passou' : 'testes passaram'} (${segundos} s).`}`);
