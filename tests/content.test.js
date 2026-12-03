// Verifica estrutura e conteúdo obrigatório do index.html (Task 3).
const path = require('path');
const { chromium } = require('playwright');

const URL = 'file://' + path.join(__dirname, '..', 'index.html');
const SECTIONS = ['inicio', 'sobre', 'linha', 'bi-excentrica', 'servicos', 'segmentos', 'estrutura', 'contato'];

let failures = 0;
const check = (ok, msg) => { if (!ok) { failures++; console.log('FAIL', msg); } };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(URL);

  check((await page.title()).includes('NEW'), 'título sem "NEW"');
  // o registro no CREA saiu do site a pedido da NEW
  check(!/CREA/i.test(await page.content()), 'menção ao CREA voltou');
  check(await page.locator('h1').count() === 1, 'precisa de exatamente um h1');
  for (const id of SECTIONS) check(await page.locator('#' + id).count() === 1, `seção #${id} ausente`);

  const html = await page.content();
  const text = await page.evaluate(() => document.body.innerText);
  check(!/burger/i.test(html), 'menciona W.Burger');
  check(!html.includes('99709'), 'exibe o telefone 99709-4211');
  check(!/\p{Extended_Pictographic}/u.test(text), 'contém emoji');
  for (const s of ['50.582.366/0001-94', 'Rua Vicente Gallati, 255', '14175-430', 'comercial@newequipamentos.ind.br']) {
    check(text.includes(s), `rodapé/contato sem "${s}"`);
  }
  check(await page.locator('a[href^="https://wa.me/5516997223976"]').count() > 0, 'sem link de WhatsApp');

  // alt vazio só vale para camadas dentro de um contêiner role="img" que já tem a descrição.
  const semAlt = await page.$$eval('img', (imgs) => imgs.filter((i) => !i.getAttribute('alt') && !i.closest('[role="img"][aria-label]')).map((i) => i.src));
  check(semAlt.length === 0, `imagens sem alt: ${semAlt.join(', ')}`);
  const quebradas = await page.$$eval('img', (imgs) => imgs.filter((i) => i.complete && i.naturalWidth === 0 && i.loading !== 'lazy').map((i) => i.src));
  check(quebradas.length === 0, `imagens quebradas: ${quebradas.join(', ')}`);

  check(await page.locator('[data-produto] .js-orcar').count() >= 4, 'cartões de produto sem botão .js-orcar');
  check(await page.locator('a.js-lightbox[href]').count() >= 4, 'galeria com menos de 4 fotos ampliáveis');
  for (const f of ['nome', 'empresa', 'email', 'telefone', 'produto', 'mensagem']) {
    check(await page.locator(`#orcamentoForm [name="${f}"]`).count() === 1, `form sem campo ${f}`);
  }
  for (const f of ['nome', 'mensagem']) {
    check(await page.locator(`#orcamentoForm [name="${f}"][required]`).count() === 1, `campo ${f} deveria ser obrigatório`);
  }
  // o e-mail é opcional (o pedido sai pelo WhatsApp ou pelo e-mail do próprio cliente), mas continua validado
  check(await page.locator('#orcamentoForm [name="email"][required]').count() === 0, 'e-mail não deveria ser obrigatório');
  // título da aba dentro do que o Google mostra, começando pelo serviço
  check((await page.title()).length <= 60 && (await page.title()).startsWith('Manutenção'), 'título da aba longo ou sem o serviço na frente');
  check(await page.locator('video[poster]').count() === 1, 'vídeo com poster ausente');
  // lista de produtos em grupos, e as perguntas que seguram o pedido respondidas no contato
  check(await page.locator('#produto optgroup').count() === 5, 'lista de produtos sem grupos');
  check(await page.locator('#contato .faq details').count() === 5, 'perguntas frequentes ausentes');
  // a lista de clientes saiu do site a pedido da NEW; ficam os segmentos atendidos
  check(await page.locator('.clients-grid').count() === 0 && !text.includes('Principais clientes') && !text.includes('Usina Caeté'), 'lista de clientes voltou');
  check(await page.locator('.segments-list li').count() === 7, 'segmentos atendidos ausentes');
  for (const produto of ['Borboleta bi‑excêntrica', 'Borboleta concêntrica', 'Retenção dupla porta', 'Esfera segmentada', 'Guilhotina', 'Gaveta e globo', 'Pressure seal']) {
    check(await page.locator(`.produto h3:has-text("${produto}")`).count() === 1, `produto "${produto}" ausente da linha`);
  }
  check(await page.locator('#item-retencao img[src*="estudio/retencao"]').count() === 1, 'retenção sem foto no estúdio');
  check(await page.locator('.outros summary:has-text("Retenção")').count() === 0, 'retenção repetida em "outros"');
  // enxugado: sem faixa de clientes, radar, recibo, linhas gigantes de contato e marcador da abertura
  for (const sel of ['.segments-band', '.map-radar', '.slip', '.contact-rows', '#valvula-abertura', '.rail-track', '.catalog-section']) {
    check(await page.locator(sel).count() === 0, `${sel} deveria ter saído`);
  }
  // um só estilo de botão principal e nenhum "quadrado" em volta das imagens de produto
  check(await page.locator('.btn--dark').count() === 0, 'ainda há botão .btn--dark');
  const imgsProduto = await page.$$eval('.produto img, .tech-render img', (i) => i.map((x) => x.getAttribute('src')));
  // todos os produtos da linha têm imagem no estúdio: nenhum painel de número no lugar da foto
  check(await page.locator('.produto .produto-ficha').count() === 0, 'ainda há painel no lugar da imagem');
  check(imgsProduto.some((src) => src.includes('esfera')), 'imagem da esfera ausente');
  check(imgsProduto.some((src) => src.includes('pressure-seal')), 'imagem da pressure seal ausente');
  check(imgsProduto.length >= 8 && imgsProduto.every((src) => src.startsWith('img/estudio/')), `imagens de produto fora do estúdio: ${imgsProduto}`);
  check(text.includes('24 anos'), 'tempo de experiência ausente');
  // atendimento 24 horas: na abertura, no contato e no fecho da página
  for (const sel of ['#inicio', '#contato', '.footer']) check((await page.textContent(sel)).includes('24 horas'), `atendimento 24 horas ausente em ${sel}`);
  check(!text.includes('Grillo Badia') && !text.includes('14176-113'), 'endereço antigo ainda aparece');
  // a redutora do render é de saneamento: não ilustra o bloco de vapor e processo
  check(await page.locator('.servico-destaque img[src*="estudio/redutora"]').count() === 0, 'redutora de saneamento no bloco de vapor');
  check(await page.locator('.servico-destaque img[src*="estudio/controle"]').count() === 1, 'válvula de controle ausente dos serviços');
  // a foto de banco de imagem (refinaria europeia) saiu: não representa os clientes da NEW
  check(await page.locator('#segmentos img').count() === 0, 'foto genérica de indústria voltou aos segmentos');
  for (const t of ['válvulas condicionadoras de vapor', 'válvulas redutoras de pressão', 'válvulas automáticas', 'Hiter', 'Foxwall']) {
    check(text.toLowerCase().includes(t.toLowerCase()), `manutenção especializada sem "${t}"`);
  }
  check(await page.locator('header a.nav-whatsapp[href^="https://wa.me/5516997223976"]').count() === 1, 'ícone do WhatsApp ausente no menu');
  check(!text.includes('72"') && !/borboletas? de 150# a 300#/.test(text), 'borboleta só até 48" Classe 150');
  check(!/18\s*clientes/i.test(text) && !text.includes('clientes atendidos'), 'contagem de clientes não deve aparecer');
  check(await page.locator('img[src*="fachada"]').count() === 1, 'foto da fachada ausente');
  check(await page.locator('#bi-excentrica img[src*="estudio/bi-excentrica"]').count() === 1, 'render da bi-excêntrica NEW ausente da ficha técnica');
  check(await page.locator('[data-produto*="Bi-excêntrica"] img[src*="estudio/bi-excentrica"]').count() === 1, 'render ausente do item do catálogo');
  for (const s of ['Caldeiraria', 'Frota própria']) check(text.includes(s), `serviço "${s}" ausente`);
  // Endereços versionados: o navegador não pode reaproveitar o CSS/JS do site antigo em cache.
  for (const sel of ['link[rel=stylesheet][href^="css/style.css"]', 'script[src^="js/main.js"]', 'script[src^="js/whatsapp.js"]']) {
    const url = await page.getAttribute(sel, sel.startsWith('link') ? 'href' : 'src');
    check(/\?v=\d+/.test(url || ''), `${sel} sem versão no endereço (${url})`);
  }

  await browser.close();
  console.log(failures ? `${failures} falha(s)` : 'content: todos passaram');
  process.exit(failures ? 1 : 0);
})();
