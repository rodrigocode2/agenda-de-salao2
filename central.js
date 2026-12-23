/* =========================================================
   Central de Configurações e Chat - HairConcept
   Tela NOVA, acrescentada ao sistema sem alterar o que já existe.
   - Abas: Meu Perfil, Equipe, Horários e Agenda, Serviços e Preços,
     Notificações e Chat (salão <-> profissional).
   - Usa as mesmas tabelas que o app já usa: estabelecimentos,
     profissionais, servicos e recados.
   - Mensagens do chat = tabela "recados" (mesmo formato do app).
   Depende de app.js (App, UI, supabaseClient, escapeHTML, mensagemAmigavel).
   ========================================================= */
(function () {
  'use strict';

  var ID = 'aba-central';
  var estado = { aba: 'perfil', conversa: null, msgs: [], profs: [], timer: null, fundo: null, vistoEm: {} };

  // ---------- utilidades ----------
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }
  function aviso(t, tipo) { try { UI.showToast(t, tipo); } catch (e) { alert(t); } }
  function erro(e) { try { return mensagemAmigavel(e); } catch (x) { return 'Não foi possível concluir agora.'; } }
  function ehProf() { return !!(window.hcSessao && window.hcSessao.ehProfissional()); }
  function estabIdLocal() { try { return localStorage.getItem('hairconcept_estab_id'); } catch (e) { return null; } }
  async function estabId() {
    try { if (window.App && App.obterEstabId) { var id = await App.obterEstabId(); if (id) return id; } } catch (e) {}
    return estabIdLocal();
  }
  function meuProfId() { try { return localStorage.getItem('hairconcept_prof_id'); } catch (e) { return null; } }
  function meusDadosProf() {
    try { return JSON.parse(localStorage.getItem('hairconcept_prof_dados') || '{}') || {}; } catch (e) { return {}; }
  }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : NaN; }
  function grana(v) { return 'R$ ' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function ler(k, padrao) { try { var v = localStorage.getItem(k); return v === null ? padrao : v; } catch (e) { return padrao; } }

  var CAMPO = 'w-full glass-input rounded-xl px-3.5 py-2.5 text-xs text-white';
  var ROTULO = 'block text-xs uppercase font-bold text-zinc-400 mb-1';
  var BTN = 'px-4 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs uppercase transition cursor-pointer';
  var BTN2 = 'px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 text-zinc-300 hover:text-white text-[10px] font-bold uppercase transition cursor-pointer';
  var BTNX = 'px-3 py-1.5 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 text-[10px] font-bold uppercase transition cursor-pointer';

  function campo(rotulo, id, tipo, valor, extra) {
    var d = el('div');
    var l = el('label', ROTULO, rotulo); l.setAttribute('for', id);
    var i = el('input', CAMPO); i.id = id; i.type = tipo || 'text'; i.value = valor || '';
    if (extra && extra.ph) i.placeholder = extra.ph;
    if (extra && extra.ro) { i.readOnly = true; i.className += ' opacity-70'; }
    d.appendChild(l); d.appendChild(i);
    return d;
  }
  function cartao(titulo, icone, sub) {
    var c = el('div', 'glass-water rounded-3xl p-6 border border-white/10 space-y-4 shadow-2xl');
    var h = el('div');
    var t = el('h3', 'text-xs font-bold uppercase text-white');
    var ic = el('i', 'fa-solid ' + icone + ' text-brand-500 mr-1.5');
    t.appendChild(ic); t.appendChild(document.createTextNode(titulo));
    h.appendChild(t);
    if (sub) h.appendChild(el('p', 'text-[11px] text-zinc-400 mt-1', sub));
    c.appendChild(h);
    return c;
  }
  function vazio(txt) { return el('p', 'text-xs text-zinc-500', txt); }

  // ---------- estrutura da tela ----------
  var ABAS = [
    { id: 'perfil', nome: 'Meu Perfil', icone: 'fa-user' },
    { id: 'equipe', nome: 'Equipe', icone: 'fa-users', soSalao: true },
    { id: 'horarios', nome: 'Horários e Agenda', icone: 'fa-clock' },
    { id: 'servicos', nome: 'Serviços e Preços', icone: 'fa-scissors' },
    { id: 'notificacoes', nome: 'Notificações', icone: 'fa-bell' },
    { id: 'chat', nome: 'Chat', icone: 'fa-comments' }
  ];

  function montarSecao() {
    if ($(ID)) return $(ID);
    var sec = el('section', 'tab-content hidden max-w-4xl mx-auto space-y-6');
    sec.id = ID;
    var topo = el('div', 'glass-water rounded-3xl p-6 border border-white/10 space-y-4 shadow-2xl');
    var cab = el('div');
    var h = el('h2', 'text-xl font-bold uppercase text-white', 'Central de Configurações');
    cab.appendChild(h);
    cab.appendChild(el('p', 'text-xs text-zinc-400', 'Perfil, equipe, horários, serviços, avisos e conversa com a equipe'));
    topo.appendChild(cab);
    var nav = el('div', 'flex flex-wrap gap-2'); nav.id = 'central-nav';
    topo.appendChild(nav);
    sec.appendChild(topo);
    var corpo = el('div', 'space-y-6'); corpo.id = 'central-corpo';
    sec.appendChild(corpo);

    var ancora = $('aba-avisos') || $('aba-configuracoes');
    if (ancora && ancora.parentNode) ancora.parentNode.insertBefore(sec, ancora.nextSibling);
    else document.body.appendChild(sec);
    return sec;
  }

  function desenharNav() {
    var nav = $('central-nav'); if (!nav) return;
    nav.textContent = '';
    ABAS.forEach(function (a) {
      if (a.soSalao && ehProf()) return;
      var b = el('button', '', '');
      b.type = 'button';
      b.id = 'central-btn-' + a.id;
      var ativo = a.id === estado.aba;
      b.className = 'px-4 py-2.5 rounded-2xl text-xs font-bold uppercase transition flex items-center gap-2 cursor-pointer ' +
        (ativo ? 'bg-brand-500/15 text-brand-500 border border-brand-500/40' : 'bg-zinc-900 border border-white/10 text-zinc-400 hover:text-white');
      b.appendChild(el('i', 'fa-solid ' + a.icone));
      b.appendChild(document.createTextNode(a.nome));
      if (a.id === 'chat') {
        var bd = el('span', 'hidden px-1.5 py-0.5 rounded-full bg-brand-500 text-white text-[9px] font-bold'); bd.id = 'central-badge-chat';
        b.appendChild(bd);
      }
      b.addEventListener('click', function () { abrirAba(a.id); });
      nav.appendChild(b);
    });
    atualizarBadge();
  }

  function abrirAba(id) {
    estado.aba = id;
    pararPolling();
    desenharNav();
    var corpo = $('central-corpo'); if (!corpo) return;
    corpo.textContent = '';
    var fn = { perfil: abaPerfil, equipe: abaEquipe, horarios: abaHorarios, servicos: abaServicos, notificacoes: abaNotificacoes, chat: abaChat }[id];
    if (fn) fn(corpo);
  }

  // ---------- Meu Perfil ----------
  async function abaPerfil(corpo) {
    if (ehProf()) {
      var d = meusDadosProf();
      var c = cartao('Meu perfil', 'fa-user', 'Seus dados de acesso na equipe. Para mudar nome ou cargo, fale com o salão pelo Chat.');
      var g = el('div', 'grid grid-cols-1 md:grid-cols-2 gap-4');
      g.appendChild(campo('Nome', 'cc-p-nome', 'text', d.nome || (window.App && App.user && App.user.name) || '', { ro: true }));
      g.appendChild(campo('Cargo', 'cc-p-cargo', 'text', d.cargo || '', { ro: true }));
      g.appendChild(campo('Salão', 'cc-p-salao', 'text', d.nome_salao || '', { ro: true }));
      c.appendChild(g);
      var b = el('button', BTN, 'Falar com o salão'); b.type = 'button';
      b.addEventListener('click', function () { abrirAba('chat'); });
      c.appendChild(b);
      corpo.appendChild(c);
      return;
    }
    var cart = cartao('Dados do salão', 'fa-store', 'Nome, contato e endereço do estabelecimento.');
    var carregando = vazio('Carregando...'); cart.appendChild(carregando);
    corpo.appendChild(cart);
    try {
      var id = await estabId();
      var r = await supabaseClient.from('estabelecimentos').select('*').eq('id', id).single();
      if (r.error) throw r.error;
      var e = r.data || {};
      estado.estab = e;
      carregando.remove();
      var g2 = el('div', 'grid grid-cols-1 md:grid-cols-2 gap-4');
      g2.appendChild(campo('Nome do salão *', 'cc-nome', 'text', e.nome_salao));
      g2.appendChild(campo('E-mail de contato *', 'cc-email', 'email', e.email));
      g2.appendChild(campo('Telefone / WhatsApp', 'cc-whats', 'text', e.whatsapp, { ph: '(00) 90000-0000' }));
      g2.appendChild(campo('CNPJ', 'cc-cnpj', 'text', e.cnpj, { ph: '00.000.000/0001-00' }));
      cart.appendChild(g2);
      cart.appendChild(campo('Endereço', 'cc-end', 'text', e.endereco, { ph: 'Rua, número - bairro - cidade/UF' }));
      var b2 = el('button', BTN, 'Salvar alterações'); b2.type = 'button';
      b2.addEventListener('click', salvarPerfilSalao);
      cart.appendChild(b2);
    } catch (err) {
      carregando.textContent = 'Não foi possível carregar agora. ' + erro(err);
    }
  }

  async function salvarPerfilSalao() {
    var nome = ($('cc-nome').value || '').trim();
    var email = ($('cc-email').value || '').trim();
    if (!nome || !email) { aviso('Preencha o nome e o e-mail do salão.', 'error'); return; }
    try {
      var id = await estabId();
      var r = await supabaseClient.from('estabelecimentos').update({
        nome_salao: nome, email: email,
        whatsapp: ($('cc-whats').value || '').trim(),
        cnpj: ($('cc-cnpj').value || '').trim(),
        endereco: ($('cc-end').value || '').trim()
      }).eq('id', id);
      if (r.error) throw r.error;
      aviso('Dados do salão salvos!');
      try { if (App.aplicarIdentidadeNoHeader) App.aplicarIdentidadeNoHeader(nome, (estado.estab && estado.estab.logo_url) || null); } catch (e) {}
    } catch (err) { aviso(erro(err), 'error'); }
  }

  // ---------- Equipe ----------
  async function abaEquipe(corpo) {
    var c = cartao('Equipe', 'fa-users', 'Profissionais do salão. Use "Conversar" para abrir o chat com cada um.');
    var topo = el('div', 'flex justify-end');
    var add = el('button', BTN, 'Adicionar profissional'); add.type = 'button';
    add.addEventListener('click', function () { irAba('aba-equipe'); });
    topo.appendChild(add); c.appendChild(topo);
    var lista = el('div', 'space-y-3'); lista.appendChild(vazio('Carregando...')); c.appendChild(lista);
    corpo.appendChild(c);
    try {
      var profs = await carregarProfs();
      lista.textContent = '';
      if (!profs.length) { lista.appendChild(vazio('Nenhum profissional cadastrado ainda.')); return; }
      profs.forEach(function (p) {
        var linha = el('div', 'p-4 rounded-2xl bg-zinc-950 border border-white/10 flex items-center justify-between gap-3 flex-wrap');
        var info = el('div');
        info.appendChild(el('h4', 'text-xs font-bold text-white uppercase', p.nome || 'Sem nome'));
        info.appendChild(el('p', 'text-[10px] text-zinc-400 mt-0.5', p.cargo || 'Cargo não informado'));
        linha.appendChild(info);
        var acoes = el('div', 'flex gap-2');
        var bc = el('button', BTN2, 'Conversar'); bc.type = 'button';
        bc.addEventListener('click', function () { estado.conversa = String(p.id); abrirAba('chat'); });
        var be = el('button', BTN2, 'Editar'); be.type = 'button';
        be.addEventListener('click', function () { try { App.abrirEditarProfissional(p.id, p.nome, p.cargo, p.cpf); } catch (e) { irAba('aba-equipe'); } });
        acoes.appendChild(bc); acoes.appendChild(be); linha.appendChild(acoes);
        lista.appendChild(linha);
      });
    } catch (err) { lista.textContent = ''; lista.appendChild(vazio('Não foi possível carregar a equipe. ' + erro(err))); }
  }

  async function carregarProfs() {
    var id = await estabId();
    var r = await supabaseClient.from('profissionais').select('*').eq('estabelecimento_id', id).order('nome', { ascending: true });
    if (r.error) throw r.error;
    estado.profs = r.data || [];
    return estado.profs;
  }

  // ---------- Horários e Agenda ----------
  async function abaHorarios(corpo) {
    var c = cartao('Horário de funcionamento', 'fa-clock', ehProf() ? 'Horário definido pelo salão.' : 'Horário padrão do salão.');
    var carregando = vazio('Carregando...'); c.appendChild(carregando);
    corpo.appendChild(c);
    try {
      var id = await estabId();
      var r = await supabaseClient.from('estabelecimentos').select('horario_abertura,horario_fechamento,modelo_agenda').eq('id', id).maybeSingle();
      if (r.error) throw r.error;
      var e = r.data || {};
      carregando.remove();
      var ro = ehProf();
      var g = el('div', 'grid grid-cols-1 md:grid-cols-2 gap-4');
      g.appendChild(campo('Abertura', 'cc-abre', 'time', e.horario_abertura ? String(e.horario_abertura).slice(0, 5) : '', { ro: ro }));
      g.appendChild(campo('Fechamento', 'cc-fecha', 'time', e.horario_fechamento ? String(e.horario_fechamento).slice(0, 5) : '', { ro: ro }));
      c.appendChild(g);
      if (ro) return;
      var b = el('button', BTN, 'Salvar horários'); b.type = 'button';
      b.addEventListener('click', salvarHorarios);
      c.appendChild(b);

      var m = cartao('Modelo da agenda', 'fa-calendar-week', 'Como a agenda abre para o salão inteiro, em qualquer aparelho.');
      var sel = el('select', CAMPO); sel.id = 'cc-modelo';
      [['semana', 'Semana do profissional (Seg a Sáb)'], ['dia', 'Agenda do dia (todos os profissionais)']].forEach(function (o) {
        var op = el('option', '', o[1]); op.value = o[0]; sel.appendChild(op);
      });
      sel.value = e.modelo_agenda || ler('hairconcept_modo_agenda', 'semana');
      sel.addEventListener('change', function () { try { App.salvarModeloAgenda(sel.value); } catch (x) { aviso('Não foi possível salvar agora.', 'error'); } });
      m.appendChild(sel);
      corpo.appendChild(m);
    } catch (err) { carregando.textContent = 'Não foi possível carregar agora. ' + erro(err); }
  }

  async function salvarHorarios() {
    var a = $('cc-abre').value, f = $('cc-fecha').value;
    if (!a || !f) { aviso('Preencha os dois horários antes de salvar.', 'error'); return; }
    if (a >= f) { aviso('O fechamento precisa ser depois da abertura.', 'error'); return; }
    try {
      var id = await estabId();
      var r = await supabaseClient.from('estabelecimentos').update({ horario_abertura: a, horario_fechamento: f }).eq('id', id);
      if (r.error) throw r.error;
      aviso('Horários salvos!');
    } catch (err) { aviso(erro(err), 'error'); }
  }

  // ---------- Serviços e Preços ----------
  async function abaServicos(corpo) {
    var c = cartao('Serviços e preços', 'fa-scissors', ehProf() ? 'Tabela de serviços do salão.' : 'Cadastre, ajuste o preço e remova serviços.');
    if (!ehProf()) {
      var f = el('div', 'grid grid-cols-1 sm:grid-cols-4 gap-3 items-end');
      f.appendChild(campo('Serviço', 'cc-s-nome', 'text', '', { ph: 'Ex: Corte feminino' }));
      f.appendChild(campo('Preço (R$)', 'cc-s-preco', 'text', '', { ph: '80,00' }));
      f.appendChild(campo('Comissão (%)', 'cc-s-com', 'number', '50'));
      var bt = el('button', BTN, 'Adicionar'); bt.type = 'button';
      bt.addEventListener('click', adicionarServico);
      f.appendChild(bt); c.appendChild(f);
    }
    var lista = el('div', 'space-y-3'); lista.id = 'cc-lista-serv'; c.appendChild(lista);
    corpo.appendChild(c);
    desenharServicos();
  }

  async function desenharServicos() {
    var lista = $('cc-lista-serv'); if (!lista) return;
    lista.textContent = ''; lista.appendChild(vazio('Carregando...'));
    try {
      var id = await estabId();
      var r = await supabaseClient.from('servicos').select('*').eq('estabelecimento_id', id).order('nome', { ascending: true });
      if (r.error) throw r.error;
      lista.textContent = '';
      var dados = r.data || [];
      if (!dados.length) { lista.appendChild(vazio('Nenhum serviço cadastrado.')); return; }
      dados.forEach(function (s) {
        var linha = el('div', 'p-4 rounded-2xl bg-zinc-950 border border-white/10 flex items-center justify-between gap-3 flex-wrap');
        var info = el('div');
        info.appendChild(el('h4', 'text-xs font-bold text-white uppercase', s.nome));
        info.appendChild(el('p', 'text-[10px] text-zinc-400 mt-0.5', 'Comissão: ' + (s.comissao == null ? '-' : s.comissao) + '%'));
        linha.appendChild(info);
        var dir = el('div', 'flex items-center gap-2');
        dir.appendChild(el('span', 'text-xs font-bold text-brand-500', grana(s.preco)));
        if (!ehProf()) {
          var be = el('button', BTN2, 'Editar preço'); be.type = 'button';
          be.addEventListener('click', function () { editarServico(s); });
          var bx = el('button', BTNX, 'Excluir'); bx.type = 'button';
          bx.addEventListener('click', function () { excluirServico(s); });
          dir.appendChild(be); dir.appendChild(bx);
        }
        linha.appendChild(dir); lista.appendChild(linha);
      });
    } catch (err) { lista.textContent = ''; lista.appendChild(vazio('Não foi possível carregar os serviços. ' + erro(err))); }
  }

  async function adicionarServico() {
    var nome = ($('cc-s-nome').value || '').trim();
    var preco = num($('cc-s-preco').value);
    var com = parseFloat($('cc-s-com').value);
    if (!nome) { aviso('Digite o nome do serviço.', 'error'); return; }
    if (!isFinite(preco) || preco < 0) { aviso('Digite um preço válido. Ex: 80,00', 'error'); return; }
    if (!isFinite(com) || com < 0 || com > 100) com = 50;
    try {
      var id = await estabId();
      var r = await supabaseClient.from('servicos').insert([{ estabelecimento_id: id, nome: nome, preco: preco, comissao: com }]);
      if (r.error) throw r.error;
      aviso('Serviço adicionado!');
      $('cc-s-nome').value = ''; $('cc-s-preco').value = '';
      desenharServicos();
    } catch (err) { aviso(erro(err), 'error'); }
  }

  async function editarServico(s) {
    var entrada = window.prompt('Novo preço para "' + s.nome + '" (R$):', String(s.preco).replace('.', ','));
    if (entrada === null) return;
    var preco = num(entrada);
    if (!isFinite(preco) || preco < 0) { aviso('Preço inválido. Ex: 80,00', 'error'); return; }
    try {
      var r = await supabaseClient.from('servicos').update({ preco: preco }).eq('id', s.id);
      if (r.error) throw r.error;
      aviso('Preço atualizado!');
      desenharServicos();
    } catch (err) { aviso(erro(err), 'error'); }
  }

  async function excluirServico(s) {
    if (!window.confirm('Excluir o serviço "' + s.nome + '"?')) return;
    try {
      var r = await supabaseClient.from('servicos').delete().eq('id', s.id);
      if (r.error) throw r.error;
      aviso('Serviço excluído.');
      desenharServicos();
    } catch (err) { aviso(erro(err), 'error'); }
  }

  // ---------- Notificações (preferências deste aparelho) ----------
  function abaNotificacoes(corpo) {
    var c = cartao('Notificações do chat', 'fa-bell', 'Valem para este aparelho.');
    function chave(nome, rotulo, desc, k, padrao) {
      var linha = el('label', 'flex items-center justify-between gap-4 p-4 rounded-2xl bg-zinc-950 border border-white/10 cursor-pointer');
      var t = el('div');
      t.appendChild(el('p', 'text-xs font-bold text-white', rotulo));
      t.appendChild(el('p', 'text-[10px] text-zinc-400 mt-0.5', desc));
      var cb = el('input'); cb.type = 'checkbox'; cb.className = 'w-5 h-5 accent-pink-500 cursor-pointer';
      cb.checked = ler(k, padrao) === '1';
      cb.addEventListener('change', function () { guardar(k, cb.checked ? '1' : '0'); aviso('Preferência salva.'); });
      linha.appendChild(t); linha.appendChild(cb);
      return linha;
    }
    c.appendChild(chave('aviso', 'Avisar quando chegar mensagem nova', 'Mostra um aviso na tela e o número de mensagens não lidas.', 'hc_chat_avisar', '1'));
    c.appendChild(chave('som', 'Tocar um som', 'Um "plim" curto quando chegar mensagem nova.', 'hc_chat_som', '0'));
    corpo.appendChild(c);
  }

  // ---------- Chat ----------
  function ehDoSalao(r) {
    var rem = String(r.remetente || '').toLowerCase();
    return rem.indexOf('👑') === 0 || rem === 'salao' || rem === 'salão' || rem.indexOf('(admin)') >= 0;
  }
  function chaveVisto() { return 'hc_chat_visto_' + (ehProf() ? 'p' + meuProfId() : 's'); }
  function lerVistos() { try { return JSON.parse(ler(chaveVisto(), '{}')) || {}; } catch (e) { return {}; } }
  function marcarVisto(conv) {
    var v = lerVistos(); v[conv] = Date.now(); guardar(chaveVisto(), JSON.stringify(v));
  }

  async function buscarMensagens() {
    var id = await estabId();
    var r = await supabaseClient.from('recados').select('*').eq('estabelecimento_id', id).order('created_at', { ascending: true });
    if (r.error) throw r.error;
    return r.data || [];
  }
  // A que conversa uma mensagem pertence ('todos' ou o id do profissional)
  function conversaDe(r) { return r.para_todos ? 'todos' : (r.profissional_id ? String(r.profissional_id) : null); }
  function mensagensDa(conv) {
    // O profissional tem uma conversa só com o salão: mensagens dele + avisos para toda a equipe.
    if (ehProf()) return estado.msgs.filter(function (r) { var c = conversaDe(r); return c === 'todos' || c === conv; });
    return estado.msgs.filter(function (r) { return conversaDe(r) === conv; });
  }
  function naoLidas(conv) {
    var visto = lerVistos()[conv] || 0;
    return mensagensDa(conv).filter(function (r) {
      var meu = ehProf() ? !ehDoSalao(r) : ehDoSalao(r);
      return !meu && new Date(r.created_at).getTime() > visto;
    }).length;
  }

  async function abaChat(corpo) {
    var caixa = el('div', 'glass-water rounded-3xl border border-white/10 shadow-2xl overflow-hidden');
    var grade = el('div', 'grid grid-cols-1 md:grid-cols-3');
    var lado = el('div', 'md:col-span-1 border-b md:border-b-0 md:border-r border-white/10 p-4 space-y-2 max-h-[520px] overflow-y-auto'); lado.id = 'cc-conversas';
    var painel = el('div', 'md:col-span-2 flex flex-col h-[520px]'); painel.id = 'cc-painel';
    grade.appendChild(lado); grade.appendChild(painel); caixa.appendChild(grade); corpo.appendChild(caixa);
    lado.appendChild(vazio('Carregando...'));
    try {
      if (!ehProf()) await carregarProfs();
      estado.msgs = await buscarMensagens();
    } catch (err) { lado.textContent = ''; lado.appendChild(vazio('Não foi possível carregar o chat. ' + erro(err))); return; }
    if (ehProf()) estado.conversa = meuProfId() ? String(meuProfId()) : 'todos';
    else if (!estado.conversa) estado.conversa = 'todos';
    desenharConversas();
    desenharPainel();
    iniciarPolling();
  }

  function desenharConversas() {
    var lado = $('cc-conversas'); if (!lado) return;
    lado.textContent = '';
    var itens = [];
    if (ehProf()) {
      itens.push({ id: estado.conversa, nome: 'Salão', sub: 'Conversa com o estabelecimento', icone: 'fa-store' });
    } else {
      itens.push({ id: 'todos', nome: 'Toda a equipe', sub: 'Aviso para todos', icone: 'fa-bullhorn' });
      estado.profs.forEach(function (p) { itens.push({ id: String(p.id), nome: p.nome || 'Sem nome', sub: p.cargo || '', icone: 'fa-user' }); });
    }
    itens.forEach(function (it) {
      var ativo = it.id === estado.conversa;
      var b = el('button', 'w-full text-left p-3 rounded-2xl flex items-center gap-3 transition cursor-pointer ' +
        (ativo ? 'bg-brand-500/15 border border-brand-500/40' : 'bg-zinc-950 border border-white/10 hover:border-white/20'));
      b.type = 'button';
      var av = el('div', 'w-9 h-9 rounded-full bg-zinc-900 border border-white/10 flex items-center justify-center text-brand-500 shrink-0');
      av.appendChild(el('i', 'fa-solid ' + it.icone));
      var meio = el('div', 'min-w-0 flex-1');
      meio.appendChild(el('p', 'text-xs font-bold text-white truncate', it.nome));
      var ult = mensagensDa(it.id).slice(-1)[0];
      meio.appendChild(el('p', 'text-[10px] text-zinc-400 truncate', ult ? ult.mensagem : it.sub));
      b.appendChild(av); b.appendChild(meio);
      var n = naoLidas(it.id);
      if (n > 0 && !ativo) b.appendChild(el('span', 'px-1.5 py-0.5 rounded-full bg-brand-500 text-white text-[9px] font-bold', String(n)));
      b.addEventListener('click', function () { estado.conversa = it.id; marcarVisto(it.id); desenharConversas(); desenharPainel(); atualizarBadge(); });
      lado.appendChild(b);
    });
  }

  function nomeConversa() {
    if (ehProf()) return 'Salão';
    if (estado.conversa === 'todos') return 'Toda a equipe';
    var p = estado.profs.filter(function (x) { return String(x.id) === estado.conversa; })[0];
    return p ? (p.nome || 'Profissional') : 'Conversa';
  }

  function desenharPainel() {
    var painel = $('cc-painel'); if (!painel) return;
    painel.textContent = '';
    var cab = el('div', 'px-5 py-3 border-b border-white/10 flex items-center gap-2');
    cab.appendChild(el('i', 'fa-solid fa-comments text-brand-500'));
    cab.appendChild(el('span', 'text-xs font-bold uppercase text-white', nomeConversa()));
    painel.appendChild(cab);
    var area = el('div', 'flex-1 overflow-y-auto p-4 space-y-2'); area.id = 'cc-mensagens';
    painel.appendChild(area);
    var form = el('div', 'p-3 border-t border-white/10 flex gap-2');
    var inp = el('input', CAMPO); inp.id = 'cc-texto'; inp.type = 'text'; inp.maxLength = 1000; inp.placeholder = 'Escreva uma mensagem...'; inp.autocomplete = 'off';
    inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); enviar(); } });
    var bt = el('button', BTN, 'Enviar'); bt.type = 'button'; bt.addEventListener('click', enviar);
    form.appendChild(inp); form.appendChild(bt); painel.appendChild(form);
    desenharMensagens(true);
  }

  function desenharMensagens(rolar) {
    var area = $('cc-mensagens'); if (!area) return;
    var perto = (area.scrollHeight - area.scrollTop - area.clientHeight) < 80;
    area.textContent = '';
    var lista = mensagensDa(estado.conversa);
    if (!lista.length) { area.appendChild(el('p', 'text-xs text-zinc-500 text-center py-6', 'Nenhuma mensagem ainda. Comece a conversa!')); return; }
    lista.forEach(function (r) {
      var meu = ehProf() ? !ehDoSalao(r) : ehDoSalao(r);
      var linha = el('div', 'flex flex-col ' + (meu ? 'items-end' : 'items-start'));
      var quando = new Date(r.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      var quem = ehDoSalao(r) ? 'Salão' : (r.remetente || 'Profissional');
      linha.appendChild(el('span', 'text-[9px] text-zinc-500 mb-0.5 px-1', quem + ' • ' + quando));
      var bolha = el('div', 'p-3 rounded-2xl max-w-[85%] text-xs break-words ' +
        (meu ? 'bg-brand-500 text-white' : 'bg-zinc-900 border border-white/10 text-zinc-200'), r.mensagem);
      linha.appendChild(bolha);
      if (!ehProf()) {
        var x = el('button', 'text-[9px] text-zinc-600 hover:text-rose-400 mt-0.5 px-1 cursor-pointer', 'apagar'); x.type = 'button';
        x.addEventListener('click', function () { apagar(r); });
        linha.appendChild(x);
      }
      area.appendChild(linha);
    });
    if (rolar || perto) area.scrollTop = area.scrollHeight;
  }

  async function enviar() {
    var inp = $('cc-texto'); if (!inp) return;
    var texto = (inp.value || '').trim();
    if (!texto) { aviso('Escreva uma mensagem antes de enviar.', 'error'); return; }
    try {
      var id = await estabId();
      var reg;
      if (ehProf()) {
        var d = meusDadosProf();
        reg = { estabelecimento_id: id, remetente: d.nome || (App.user && App.user.name) || 'Profissional', mensagem: texto,
                profissional_id: meuProfId() || null, para_todos: false, lido: false };
      } else {
        var todos = estado.conversa === 'todos';
        reg = { estabelecimento_id: id, remetente: '👑 Salão (Admin)', mensagem: texto,
                profissional_id: todos ? null : estado.conversa, para_todos: todos, lido: false };
      }
      var r = await supabaseClient.from('recados').insert([reg]);
      if (r.error) throw r.error;
      inp.value = '';
      estado.msgs = await buscarMensagens();
      marcarVisto(estado.conversa);
      desenharMensagens(true); desenharConversas();
    } catch (err) { aviso(erro(err), 'error'); }
  }

  async function apagar(r) {
    if (!window.confirm('Apagar esta mensagem?')) return;
    try {
      var x = await supabaseClient.from('recados').delete().eq('id', r.id);
      if (x.error) throw x.error;
      estado.msgs = estado.msgs.filter(function (m) { return m.id !== r.id; });
      desenharMensagens(false); desenharConversas();
    } catch (err) { aviso(erro(err), 'error'); }
  }

  // ---------- atualização automática e avisos ----------
  function pararPolling() { if (estado.timer) { clearInterval(estado.timer); estado.timer = null; } }
  function iniciarPolling() {
    pararPolling();
    estado.timer = setInterval(async function () {
      if (document.hidden) return;
      var sec = $(ID);
      if (!sec || sec.classList.contains('hidden') || estado.aba !== 'chat') { pararPolling(); return; }
      try {
        var novas = await buscarMensagens();
        if (novas.length !== estado.msgs.length || (novas.length && estado.msgs.length && novas[novas.length - 1].id !== estado.msgs[estado.msgs.length - 1].id)) {
          estado.msgs = novas;
          marcarVisto(estado.conversa);
          desenharMensagens(false); desenharConversas();
        }
      } catch (e) { /* tenta de novo no próximo ciclo */ }
    }, 8000);
  }

  function totalNaoLidas() {
    if (ehProf()) return naoLidas(String(meuProfId() || 'todos'));
    var convs = {};
    estado.msgs.forEach(function (r) { var c = conversaDe(r); if (c) convs[c] = 1; });
    var soma = 0;
    Object.keys(convs).forEach(function (c) {
      if (ehProf() && c !== 'todos' && c !== String(meuProfId())) return;
      soma += naoLidas(c);
    });
    return soma;
  }
  function atualizarBadge() {
    var n = totalNaoLidas();
    ['central-badge-chat', 'hc-badge-chat'].forEach(function (i) {
      var b = $(i); if (!b) return;
      b.textContent = String(n); b.classList.toggle('hidden', n <= 0);
    });
  }
  function bipe() {
    try {
      var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      var ctx = new C(), o = ctx.createOscillator(), g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination); o.frequency.value = 880; g.gain.value = 0.05;
      o.start(); setTimeout(function () { o.stop(); ctx.close(); }, 160);
    } catch (e) {}
  }

  // Verificação leve em segundo plano (a cada 45s) só para o número de não lidas
  async function conferirEmFundo() {
    if (document.hidden) return;
    var papel = window.hcSessao && window.hcSessao.papel;
    if (!papel) return;
    var sec = $(ID);
    if (sec && !sec.classList.contains('hidden') && estado.aba === 'chat') return; // o chat aberto já se atualiza
    try {
      var antes = totalNaoLidas();
      if (!ehProf()) { try { await carregarProfs(); } catch (e) {} }
      estado.msgs = await buscarMensagens();
      var depois = totalNaoLidas();
      atualizarBadge();
      if (depois > antes && ler('hc_chat_avisar', '1') === '1') {
        aviso('Você recebeu uma mensagem nova no Chat.');
        if (ler('hc_chat_som', '0') === '1') bipe();
      }
    } catch (e) { /* silencioso */ }
  }

  // ---------- ligação com o menu ----------
  function abrirCentral(qual) {
    if (qual) estado.aba = qual;
    irAba(ID);
  }
  function iniciar() {
    var sec = montarSecao();
    // Quando a tela aparece (pelo menu do app), desenha a aba atual.
    new MutationObserver(function () {
      if (!sec.classList.contains('hidden')) {
        if (ehProf() && estado.aba === 'equipe') estado.aba = 'perfil';
        abrirAba(estado.aba);
      } else {
        pararPolling();
      }
    }).observe(sec, { attributes: true, attributeFilter: ['class'] });
    // Botões do menu lateral (acrescentados no index.html)
    var bc = $('hc-btn-central'); if (bc) bc.addEventListener('click', function () { estado.aba = 'perfil'; abrirCentral(); });
    var bh = $('hc-btn-chat'); if (bh) bh.addEventListener('click', function () { estado.aba = 'chat'; abrirCentral(); });
    setInterval(conferirEmFundo, 45000);
    setTimeout(conferirEmFundo, 4000);
  }

  window.HCCentral = { abrir: abrirCentral };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
