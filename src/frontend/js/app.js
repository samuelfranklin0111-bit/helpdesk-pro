import { api } from './api.js';

// ---------- Dados fixos ----------
// Na tela usamos a palavra "pedido"; no sistema e nos documentos, "chamado". É a mesma coisa.
const STATUSES = ['Aberto', 'Em andamento', 'Concluído'];
const PRIORITIES = ['Baixa', 'Média', 'Alta'];
const CATEGORY_OPTIONS = [
  ['Hardware', 'Equipamento (computador, impressora...)'],
  ['Software', 'Programa ou sistema'],
  ['Rede', 'Internet ou rede'],
  ['Acesso e conta', 'Senha ou acesso'],
  ['Outros', 'Outro assunto'],
];
const PRIORITY_CHOICES = [
  ['Baixa', 'Pode esperar'],
  ['Média', 'Importante'],
  ['Alta', 'Urgente'],
];
const ROLE_LABEL = { solicitante: 'Solicitante', tecnico: 'Técnico', administrador: 'Administrador' };
const STATUS_CLASS = { Aberto: 'aberto', 'Em andamento': 'andamento', Concluído: 'concluido' };
const STATUS_HINT = {
  Aberto: 'Pedido recebido. Estamos esperando um técnico começar o atendimento.',
  'Em andamento': 'Um técnico está cuidando deste pedido.',
  Concluído: 'Pedido resolvido. Veja a solução logo abaixo.',
};
const STEP_NOTE = ['Recebemos o pedido', 'Um técnico está cuidando', 'Pedido resolvido'];
const COUNTER_INFO = {
  Aberto: ['Abertos', 'Esperando um técnico começar'],
  'Em andamento': ['Em andamento', 'Um técnico está cuidando'],
  Concluído: ['Concluídos', 'Já foram resolvidos'],
};
const ACTION_LABEL = {
  aberto: 'Pedido aberto',
  assumido: 'Técnico assumiu o pedido',
  devolvido: 'Pedido devolvido à fila',
  concluido: 'Pedido concluído',
};

const root = document.getElementById('app');
const toasts = document.getElementById('toasts');
let me = null; // usuário logado
let params = new URLSearchParams(); // parâmetros depois do ? no endereço

// ---------- Utilidades ----------
// Todo texto vindo do servidor passa por esc() antes de entrar no HTML (evita injeção de código).
const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (iso) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const $ = (selector, scope = document) => scope.querySelector(selector);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function toast(message, type = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  toasts.append(el);
  setTimeout(() => el.remove(), 5000);
}

const options = (list, selected = '', emptyLabel = '') =>
  (emptyLabel ? `<option value="">${esc(emptyLabel)}</option>` : '') +
  list.map((item) => `<option value="${esc(item)}"${item === selected ? ' selected' : ''}>${esc(item)}</option>`).join('');

const statusBadge = (s) => `<span class="badge ${STATUS_CLASS[s]}">${esc(s)}</span>`;
const prioText = (p) => `<span class="prio ${p === 'Alta' ? 'alta' : ''}">Prioridade ${esc(p)}</span>`;
const queryString = (obj) => {
  const parts = Object.entries(obj).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
  return parts.length ? `?${parts.join('&')}` : '';
};

function go(path) {
  if (location.hash === `#${path}`) render();
  else location.hash = path;
}

// Executa a ação de um botão: bloqueia o botão enquanto espera e mostra o erro se falhar.
async function withButton(button, action, onError) {
  button.disabled = true;
  try {
    await action();
  } catch (err) {
    if (err.status === 401 && me) return sessionExpired();
    onError ? onError(err) : toast(err.message, 'error');
  } finally {
    button.disabled = false;
  }
}

function sessionExpired() {
  me = null;
  toast('Sua sessão terminou. Entre novamente.', 'error');
  go('/login');
}

// ---------- Estrutura da página ----------
function shell(active, narrow = false) {
  const link = (path, key, label) => `<a href="#${path}"${active === key ? ' class="on" aria-current="page"' : ''}>${label}</a>`;
  root.innerHTML = `
    <header class="top"><div class="top-in">
      <a class="brand" href="#/painel"><span class="dot" aria-hidden="true"></span>HelpDesk Pro</a>
      <nav aria-label="Principal">
        ${link('/painel', 'painel', 'Início')}
        ${link('/chamados', 'chamados', 'Pedidos')}
        ${me.role === 'administrador' ? link('/usuarios', 'usuarios', 'Usuários') : ''}
      </nav>
      <div class="who">
        <span class="who-name">${esc(me.name)} · ${ROLE_LABEL[me.role]}</span>
        <a class="btn small primary" href="#/chamados/novo">Pedir ajuda</a>
        <button class="btn small ghost" id="logout" type="button">Sair</button>
      </div>
    </div></header>
    <main class="page${narrow ? ' narrow' : ''}" id="main" tabindex="-1"></main>`;
  $('#logout').onclick = (e) =>
    withButton(e.target, async () => {
      await api.post('/auth/logout');
      me = null;
      toast('Você saiu da conta.');
      go('/login');
    });
  return $('#main');
}

const errorBox = (message) => `<p class="alert error">${esc(message)}</p>`;
const showFormError = (message, selector = '#error') => {
  $(selector).innerHTML = errorBox(message);
};

// ---------- Entrar e cadastrar ----------
const showPasswordField = '<label class="check"><input type="checkbox" id="show"> Mostrar a senha</label>';

function authPage({ title, lead, fields, button, alt }) {
  root.innerHTML = `
    <div class="auth"><div class="auth-box">
      <h1>${title}</h1><p class="lead">${lead}</p>
      <form id="form" novalidate>
        <div id="error" role="alert"></div>
        ${fields}
        ${showPasswordField}
        <button class="btn primary big wide" type="submit">${button}</button>
      </form>
      <p class="auth-alt">${alt}</p>
    </div></div>`;
  $('#show').onchange = (e) => {
    $('#password').type = e.target.checked ? 'text' : 'password';
  };
  return $('#form');
}

async function loginView() {
  const form = authPage({
    title: 'Entrar no HelpDesk Pro',
    lead: 'Peça ajuda e acompanhe o atendimento.',
    fields: `
      <div class="field"><label for="email">Seu e-mail</label><input id="email" name="email" type="email" autocomplete="username" placeholder="nome@exemplo.com" required></div>
      <div class="field"><label for="password">Sua senha</label><input id="password" name="password" type="password" autocomplete="current-password" required></div>`,
    button: 'Entrar',
    alt: 'Ainda não tem conta? <a href="#/cadastro">Criar conta</a>',
  });
  form.onsubmit = (e) => {
    e.preventDefault();
    withButton($('button[type=submit]', form), async () => {
      const { user } = await api.post('/auth/login', { email: $('#email').value, password: $('#password').value });
      me = user;
      toast(`Olá, ${user.name}.`);
      go('/painel');
    }, (err) => showFormError(err.message));
  };
}

async function registerView() {
  const form = authPage({
    title: 'Criar conta',
    lead: 'É rápido. Sua conta começa com o perfil Solicitante.',
    fields: `
      <div class="field"><label for="name">Seu nome</label><input id="name" name="name" maxlength="80" autocomplete="name" required></div>
      <div class="field"><label for="email">Seu e-mail</label><input id="email" name="email" type="email" autocomplete="username" placeholder="nome@exemplo.com" required></div>
      <div class="field"><label for="password">Crie uma senha</label><input id="password" name="password" type="password" autocomplete="new-password" maxlength="64" required><small>De 8 a 64 caracteres, com pelo menos uma letra e um número.</small></div>`,
    button: 'Criar conta',
    alt: 'Já tem conta? <a href="#/login">Entrar</a>',
  });
  form.onsubmit = (e) => {
    e.preventDefault();
    withButton($('button[type=submit]', form), async () => {
      const body = { name: $('#name').value, email: $('#email').value, password: $('#password').value };
      await api.post('/auth/register', body);
      const { user } = await api.post('/auth/login', { email: body.email, password: body.password });
      me = user;
      toast('Conta criada. Bem-vindo ao HelpDesk Pro.');
      go('/painel');
    }, (err) => showFormError(err.message));
  };
}

// ---------- Início (painel) ----------
const ticketRow = (t) => `
  <a class="ticket" href="#/chamados/${t.id}">
    <span>
      <span class="ticket-title">${esc(t.title)}</span>
      <span class="ticket-meta">Pedido #${t.id} · ${esc(t.category)} · ${prioText(t.priority)}${me.role === 'solicitante' ? '' : ` · de ${esc(t.requesterName)}`} · ${t.assigneeName ? `com ${esc(t.assigneeName)}` : 'ainda sem técnico'}</span>
    </span>
    ${statusBadge(t.status)}
  </a>`;

async function dashboardView() {
  const main = shell('painel');
  const first = me.name.split(' ')[0];
  const lead = {
    solicitante: 'Aqui você acompanha os seus pedidos de ajuda.',
    tecnico: 'Aqui estão os pedidos que precisam de atenção.',
    administrador: 'Visão geral de todos os pedidos.',
  }[me.role];
  main.innerHTML = `
    <header class="hero">
      <div><h1>Olá, ${esc(first)}</h1><p class="lead">${lead}</p></div>
      <a class="btn primary big" href="#/chamados/novo">Pedir ajuda</a>
    </header>
    <section aria-labelledby="h-resumo">
      <h2 id="h-resumo">Resumo dos pedidos</h2>
      <form class="filters" aria-label="Filtrar o resumo">
        <div class="field"><label for="f-status">Situação</label><select id="f-status">${options(STATUSES, '', 'Todas')}</select></div>
        <div class="field"><label for="f-prio">Prioridade</label><select id="f-prio">${options(PRIORITIES, '', 'Todas')}</select></div>
      </form>
      <div id="summary" class="loading">Carregando…</div>
    </section>
    <section aria-labelledby="h-recentes">
      <div class="section-head"><h2 id="h-recentes">Pedidos recentes</h2><a href="#/chamados">Ver todos os pedidos</a></div>
      <div id="recent" class="loading">Carregando…</div>
    </section>`;
  const load = async () => {
    try {
      const q = queryString({ status: $('#f-status').value, priority: $('#f-prio').value });
      const [d, list] = await Promise.all([api.get(`/dashboard${q}`), api.get(`/tickets${q}`)]);
      $('#summary').className = '';
      $('#summary').innerHTML = `
        <p class="total"><strong>${plural(d.total, 'pedido', 'pedidos')}</strong> no total</p>
        <div class="counters">${STATUSES.map((s) => `
          <a class="counter ${STATUS_CLASS[s]}" href="#/chamados?status=${encodeURIComponent(s)}">
            <span class="counter-n">${d.byStatus[s]}</span>
            <span class="counter-t">${COUNTER_INFO[s][0]}</span>
            <span class="counter-h">${COUNTER_INFO[s][1]}</span>
          </a>`).join('')}</div>
        <dl class="prio-strip">${PRIORITIES.map((p) => `<div><dt>Prioridade ${p}</dt><dd>${d.byPriority[p]}</dd></div>`).join('')}</dl>`;
      $('#recent').className = '';
      $('#recent').innerHTML = list.tickets.length
        ? `<div class="tickets">${list.tickets.slice(0, 5).map(ticketRow).join('')}</div>`
        : `<div class="empty">${me.role === 'solicitante' ? 'Você ainda não fez nenhum pedido. Quando precisar de ajuda, clique em <strong>Pedir ajuda</strong>.' : 'Nenhum pedido por aqui.'}</div>`;
    } catch (err) {
      if (err.status === 401) return sessionExpired();
      $('#summary').className = '';
      $('#summary').innerHTML = errorBox(err.message);
      $('#recent').innerHTML = '';
    }
  };
  $('#f-status').onchange = load;
  $('#f-prio').onchange = load;
  await load();
}

// ---------- Lista de pedidos ----------
const listUrl = (status, priority) => `#/chamados${queryString({ status, priority })}`;

async function ticketsView() {
  const main = shell('chamados');
  const status = STATUSES.includes(params.get('status')) ? params.get('status') : '';
  const priority = PRIORITIES.includes(params.get('priority')) ? params.get('priority') : '';
  const chip = (value, label) =>
    `<a class="chip${status === value ? ' on' : ''}" href="${listUrl(value, priority)}"${status === value ? ' aria-current="true"' : ''}>${label}</a>`;
  main.innerHTML = `
    <header class="hero"><div><h1>Pedidos</h1><p class="lead">${me.role === 'solicitante' ? 'Todos os seus pedidos e o andamento de cada um.' : 'Pedidos abertos e os que estão com você.'}</p></div>
      <a class="btn primary big" href="#/chamados/novo">Pedir ajuda</a></header>
    <div class="toolbar">
      <nav class="chips" aria-label="Filtrar por situação">${chip('', 'Todos')}${chip('Aberto', 'Abertos')}${chip('Em andamento', 'Em andamento')}${chip('Concluído', 'Concluídos')}</nav>
      <div class="field"><label for="f-prio">Prioridade</label><select id="f-prio">${options(PRIORITIES, priority, 'Todas')}</select></div>
    </div>
    <div id="result" class="loading">Carregando…</div>`;
  $('#f-prio').onchange = (e) => go(listUrl(status, e.target.value).slice(1));
  const result = $('#result');
  try {
    const { tickets } = await api.get(`/tickets${queryString({ status, priority })}`);
    result.className = '';
    result.innerHTML = tickets.length
      ? `<div class="tickets">${tickets.map(ticketRow).join('')}</div>`
      : `<div class="empty">Nenhum pedido encontrado${status || priority ? ' com esse filtro' : ''}. <a href="#/chamados/novo">Pedir ajuda</a></div>`;
  } catch (err) {
    if (err.status === 401) return sessionExpired();
    result.className = '';
    result.innerHTML = errorBox(err.message);
  }
}

// ---------- Novo pedido ----------
async function newTicketView() {
  const main = shell('novo', true);
  main.innerHTML = `
    <a class="back" href="#/chamados">← Voltar</a>
    <header class="ticket-head"><h1>Pedir ajuda</h1><p class="lead">Conte o que está acontecendo. Quanto mais detalhes, mais rápido conseguimos ajudar.</p></header>
    <form id="form" class="panel" novalidate>
      <div id="error" role="alert"></div>
      <div class="field"><label for="title">Resumo do problema</label><input id="title" name="title" maxlength="100" placeholder="Ex.: O computador não liga" required><small>Em poucas palavras (até 100 letras).</small></div>
      <div class="field"><label for="description">Conte com detalhes</label><textarea id="description" name="description" maxlength="1000" placeholder="Ex.: Desde ontem o computador da sala 3 não liga. A luz da frente não acende." required></textarea><small>Escreva pelo menos 10 letras.</small></div>
      <div class="field"><label for="category">Tipo de problema</label><select id="category" name="category">${CATEGORY_OPTIONS.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('')}</select></div>
      <fieldset class="choice"><legend>Qual a urgência?</legend>
        <div class="choice-grid">${PRIORITY_CHOICES.map(([v, l]) => `<label class="opt"><input type="radio" name="priority" value="${esc(v)}"${v === 'Média' ? ' checked' : ''}><span>${esc(l)}<small>${esc(v)}</small></span></label>`).join('')}</div>
      </fieldset>
      <button class="btn primary big wide" type="submit">Enviar pedido</button>
    </form>`;
  const form = $('#form');
  form.onsubmit = (e) => {
    e.preventDefault();
    withButton($('button[type=submit]', form), async () => {
      const body = {
        title: $('#title').value,
        description: $('#description').value,
        category: $('#category').value,
        priority: $('input[name="priority"]:checked').value,
      };
      const { ticket } = await api.post('/tickets', body);
      toast(`Pedido #${ticket.id} enviado.`);
      go(`/chamados/${ticket.id}`);
    }, (err) => showFormError(err.message));
  };
}

// ---------- Detalhe do pedido ----------
async function ticketView(id) {
  const main = shell('chamados', true);
  main.innerHTML = '<p class="loading">Carregando…</p>';
  const { ticket } = await api.get(`/tickets/${id}`);
  draw(ticket);

  function draw(t) {
    const current = STATUSES.indexOf(t.status);
    const isTech = me.role !== 'solicitante';
    const canWork = isTech && t.status === 'Em andamento' && (me.role === 'administrador' || t.assignedTo === me.id);
    const stepNote = (i) => (i === 1 && t.assigneeName && t.status !== 'Aberto' ? `${esc(t.assigneeName)} está cuidando` : STEP_NOTE[i]);

    main.innerHTML = `
      <a class="back" href="#/chamados">← Voltar para os pedidos</a>
      <header class="ticket-head">
        <p class="num">Pedido #${t.id}</p>
        <h1>${esc(t.title)}</h1>
        ${statusBadge(t.status)}
      </header>
      <ol class="steps" aria-label="Andamento do pedido">
        ${STATUSES.map((s, i) => `<li class="${i < current ? 'done' : i === current ? 'current' : ''}"${i === current ? ' aria-current="step"' : ''}><strong>${esc(s)}</strong><small>${stepNote(i)}</small></li>`).join('')}
      </ol>
      <p class="hint ${STATUS_CLASS[t.status]}">${STATUS_HINT[t.status]}</p>

      ${isTech && t.status === 'Aberto' ? `<section class="panel"><h2>Atendimento</h2><div class="actions"><button class="btn primary" id="assume" type="button">Assumir pedido</button></div></section>` : ''}
      ${canWork ? `<section class="panel"><h2>Atendimento</h2>
        <form id="finish" novalidate><div id="finish-error" role="alert"></div>
          <div class="field"><label for="solution">Solução aplicada</label><textarea id="solution" maxlength="1000" required></textarea><small>Conte o que foi feito (de 10 a 1000 letras). É obrigatório para concluir.</small></div>
          <div class="actions"><button class="btn primary" type="submit">Concluir com solução</button><button class="btn" id="release" type="button">Devolver à fila</button></div>
        </form></section>` : ''}

      ${t.solution ? `<section class="panel solution"><h2>Solução</h2><p class="body">${esc(t.solution)}</p></section>` : ''}
      <section class="panel"><h2>O que foi pedido</h2><p class="body">${esc(t.description)}</p></section>
      <section class="panel"><h2>Detalhes</h2><dl class="meta">
        <div><dt>Situação</dt><dd>${esc(t.status)}</dd></div>
        <div><dt>Prioridade</dt><dd>${esc(t.priority)}</dd></div>
        <div><dt>Tipo</dt><dd>${esc(t.category)}</dd></div>
        <div><dt>Quem pediu</dt><dd>${esc(t.requesterName)}</dd></div>
        <div><dt>Técnico responsável</dt><dd>${t.assigneeName ? esc(t.assigneeName) : 'Ainda sem técnico'}</dd></div>
        <div><dt>Aberto em</dt><dd>${fmt(t.createdAt)}</dd></div>
        <div><dt>Última atualização</dt><dd>${fmt(t.updatedAt)}</dd></div>
      </dl></section>

      <section class="panel"><h2>Conversa</h2>
        ${t.comments.length ? `<ul class="comments">${t.comments.map((c) => `<li><span class="who2">${esc(c.authorName)}</span><span class="when">${fmt(c.createdAt)}</span><p class="body">${esc(c.text)}</p></li>`).join('')}</ul>` : '<p class="loading">Ainda não há mensagens.</p>'}
        ${t.status !== 'Concluído' ? `<form id="comment" novalidate><div id="comment-error" role="alert"></div>
          <div class="field"><label for="text">Escrever uma mensagem</label><textarea id="text" maxlength="500" required></textarea><small>Até 500 letras.</small></div>
          <button class="btn" type="submit">Enviar mensagem</button></form>` : '<p class="loading">Pedido concluído: não aceita novas mensagens.</p>'}
      </section>

      <section class="panel"><h2>Histórico</h2><ol class="timeline">
        ${t.history.map((h) => `<li><strong>${ACTION_LABEL[h.action]}</strong> · ${esc(h.userName)}<span class="when">${fmt(h.createdAt)}${h.fromStatus ? ` · de ${esc(h.fromStatus)} para ${esc(h.toStatus)}` : ''}</span></li>`).join('')}
      </ol></section>`;

    const run = (button, action, successMessage, errorSelector) =>
      withButton(button, async () => {
        await action();
        toast(successMessage);
      }, (err) => (errorSelector ? showFormError(err.message, errorSelector) : toast(err.message, 'error')));

    if ($('#assume')) $('#assume').onclick = (e) => run(e.target, async () => draw((await api.post(`/tickets/${t.id}/assume`)).ticket), 'Pedido assumido.');
    if ($('#release')) $('#release').onclick = (e) => run(e.target, async () => draw((await api.patch(`/tickets/${t.id}/status`, { status: 'Aberto' })).ticket), 'Pedido devolvido à fila.');
    if ($('#finish')) {
      $('#finish').onsubmit = (e) => {
        e.preventDefault();
        run($('#finish button[type=submit]'), async () => draw((await api.patch(`/tickets/${t.id}/status`, { status: 'Concluído', solution: $('#solution').value })).ticket), 'Pedido concluído.', '#finish-error');
      };
    }
    if ($('#comment')) {
      $('#comment').onsubmit = (e) => {
        e.preventDefault();
        run($('#comment button'), async () => {
          await api.post(`/tickets/${t.id}/comments`, { text: $('#text').value });
          draw((await api.get(`/tickets/${t.id}`)).ticket);
        }, 'Mensagem enviada.', '#comment-error');
      };
    }
  }
}

// ---------- Usuários (administrador) ----------
async function usersView() {
  const main = shell('usuarios', true);
  main.innerHTML = '<header class="ticket-head"><h1>Usuários</h1><p class="lead">Defina o perfil de cada pessoa. Quem se cadastra começa como Solicitante.</p></header><div id="result" class="loading">Carregando…</div>';
  const { users } = await api.get('/users');
  $('#result').className = '';
  $('#result').innerHTML = `<div class="users">${users.map((u) => `
    <div class="user-row">
      <div class="info"><strong>${esc(u.name)}</strong><span>${esc(u.email)}</span></div>
      <div class="controls">
        <select aria-label="Perfil de ${esc(u.name)}" data-id="${u.id}">${Object.entries(ROLE_LABEL).map(([v, l]) => `<option value="${v}"${v === u.role ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <button class="btn" type="button" data-save="${u.id}">Salvar perfil</button>
      </div>
    </div>`).join('')}</div>`;
  main.querySelectorAll('[data-save]').forEach((button) => {
    button.onclick = () => {
      const select = $(`select[data-id="${button.dataset.save}"]`, main);
      withButton(button, async () => {
        await api.patch(`/users/${button.dataset.save}/role`, { role: select.value });
        toast('Perfil atualizado.');
      });
    };
  });
}

// ---------- Rotas ----------
const routes = [
  { pattern: /^\/login$/, isPublic: true, view: loginView },
  { pattern: /^\/cadastro$/, isPublic: true, view: registerView },
  { pattern: /^\/painel$/, view: dashboardView },
  { pattern: /^\/chamados$/, view: ticketsView },
  { pattern: /^\/chamados\/novo$/, view: newTicketView },
  { pattern: /^\/chamados\/(\d+)$/, view: ticketView },
  { pattern: /^\/usuarios$/, role: 'administrador', view: usersView },
];

async function render() {
  const [path, query = ''] = (location.hash.slice(1) || '/painel').split('?');
  params = new URLSearchParams(query);
  const route = routes.find((r) => r.pattern.test(path));
  if (!route) return go(me ? '/painel' : '/login');
  if (!route.isPublic && !me) return go('/login');
  if (route.isPublic && me) return go('/painel');
  if (route.role && me.role !== route.role) return go('/painel');
  try {
    await route.view(...path.match(route.pattern).slice(1));
    window.scrollTo?.(0, 0);
  } catch (err) {
    if (err.status === 401) return sessionExpired();
    const main = $('#main') || root;
    main.innerHTML = `${errorBox(err.message)}<p><a href="#/chamados">← Voltar para os pedidos</a></p>`;
  }
}

window.addEventListener('hashchange', render);

(async function boot() {
  try {
    me = (await api.get('/auth/me')).user;
  } catch {
    me = null;
  }
  await render();
})();
