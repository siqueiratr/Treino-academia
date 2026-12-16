"use strict";
/* Treino na academia — PWA offline.
   Dados salvos no aparelho (localStorage). O código traz só a estrutura
   da divisão/exercícios; o histórico entra por Importar backup (Dados). */

const STORAGE_KEY = "treino-na-academia-v1";
const BACKUP_APP = "treino-na-academia";
const BACKUP_VERSION = 1;

const DIAS = [
  { key: "seg", nome: "Segunda", curto: "Seg", treino: "Superior" },
  { key: "ter", nome: "Terça", curto: "Ter", treino: "Pernas · Quadríceps" },
  { key: "qua", nome: "Quarta", curto: "Qua", treino: "Descanso" },
  { key: "qui", nome: "Quinta", curto: "Qui", treino: "Pull" },
  { key: "sex", nome: "Sexta", curto: "Sex", treino: "Push" },
  { key: "sab", nome: "Sábado", curto: "Sáb", treino: "Pernas · Posterior" },
  { key: "dom", nome: "Domingo", curto: "Dom", treino: "Descanso" }
];

// [id, dia, grupo, nome, séries, repMin, repMax, descansoSeg, descansoLabel, porLado]
const SEED = [
  [1,"seg","Peito","Supino inclinado halteres",3,6,8,120,"120s",true],
  [2,"seg","Peito","Supino declinado articulado",3,8,10,120,"120s",true],
  [3,"seg","Costas","Remada alta articulada",3,6,8,120,"120s",true],
  [4,"seg","Costas","Puxada alta pronada",3,8,10,120,"120s",true],
  [5,"seg","Ombros","Elevação lateral",3,8,12,90,"90s",true],
  [6,"seg","Bíceps","Rosca direta",3,8,12,90,"90s",false],
  [7,"seg","Tríceps","Tríceps corda",2,10,15,90,"90s",false],
  [8,"ter","Quadríceps","Agachamento livre",3,6,8,180,"3min",true],
  [9,"ter","Quadríceps","Leg press",3,6,8,120,"2min",false],
  [10,"ter","Quadríceps","Cadeira extensora",3,10,12,120,"2min",false],
  [11,"ter","Posteriores","Mesa flexora",3,10,12,90,"90s",false],
  [12,"ter","Adutora","Adutora máquina",3,8,12,60,"60s",false],
  [13,"ter","Panturrilhas","Panturrilha em pé",3,10,12,90,"90s",true],
  [14,"ter","Panturrilhas","Panturrilha sentado",3,10,12,90,"90s",false],
  [15,"qui","Costas","Puxada barra romana",3,6,10,120,"120s",false],
  [16,"qui","Costas","Remada sentada",3,8,10,90,"90s",false],
  [17,"qui","Costas","Remada articulada pronada",3,8,10,90,"90s",true],
  [18,"qui","Posterior de ombro","Crucifixo inverso",3,12,15,90,"90s",false],
  [19,"qui","Bíceps","Rosca direta barra W",3,8,10,90,"90s",false],
  [20,"qui","Bíceps","Rosca com rotação",3,10,12,90,"90s",false],
  [21,"qui","Antebraço","Antebraço supinada",3,10,12,90,"90s",false],
  [22,"qui","Antebraço","Antebraço pronada",3,10,12,90,"90s",false],
  [23,"sex","Peito","Supino declinado articulado",3,6,8,90,"90s",true],
  [24,"sex","Peito","Supino inclinado articulado",3,6,8,90,"90s",true],
  [25,"sex","Peito","Crucifixo máquina",3,8,12,90,"90s",false],
  [26,"sex","Ombros","Desenvolvimento",3,8,10,120,"120s",true],
  [27,"sex","Ombros","Elevação lateral",3,8,12,90,"90s",true],
  [28,"sex","Tríceps","Tríceps francês",3,8,12,90,"90s",false],
  [29,"sex","Tríceps","Tríceps corda",2,8,12,90,"90s",false],
  [30,"sab","Posterior","Stiff",3,6,10,120,"120s",true],
  [31,"sab","Posterior","Cadeira flexora",3,8,12,90,"90s",false],
  [32,"sab","Glúteos","Hip thrust",3,8,12,150,"2-3min",true],
  [33,"sab","Quadríceps","Hack squat",3,8,12,150,"2-3min",true],
  [34,"sab","Abdutora","Abdutora máquina",3,8,12,60,"60s",false],
  [35,"sab","Panturrilha","Panturrilha sentada",4,12,15,90,"90s",false]
];

function seedExercises() {
  return SEED.map((r, i) => ({
    id: r[0], dayKey: r[1], groupName: r[2], name: r[3], targetSets: r[4],
    repMin: r[5], repMax: r[6], restSeconds: r[7], restLabel: r[8],
    perSide: r[9], sortOrder: i
  }));
}

let state = loadState();
let diaSelecionado = diaInicial();
let historicoAberto = new Set();
let editando = null; // {exerciseId, sessionId|null}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.exercises) && Array.isArray(parsed.sessions)) return parsed;
    }
  } catch (e) { /* dados corrompidos: volta ao seed */ }
  return { version: BACKUP_VERSION, exercises: seedExercises(), sessions: [] };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function diaHojeKey() {
  return ["dom", "seg", "ter", "qua", "qui", "sex", "sab"][new Date().getDay()];
}
function ehDescanso(key) { return key === "qua" || key === "dom"; }
function proximoTreinoKey() {
  const ordem = ["seg", "ter", "qua", "qui", "sex", "sab", "dom"];
  let i = ordem.indexOf(diaHojeKey());
  for (let n = 0; n < 7; n++) {
    i = (i + 1) % 7;
    if (!ehDescanso(ordem[i])) return ordem[i];
  }
  return "seg";
}
function diaInicial() {
  return diaHojeKey();
}
function proximoTreinoApos(key) {
  const ordem = ["seg", "ter", "qua", "qui", "sex", "sab", "dom"];
  let i = ordem.indexOf(key);
  for (let n = 0; n < 7; n++) {
    i = (i + 1) % 7;
    if (!ehDescanso(ordem[i])) return ordem[i];
  }
  return "seg";
}
function diaInfo(key) { return DIAS.find((d) => d.key === key); }

function sessoesDo(exerciseId) {
  return state.sessions
    .filter((s) => s.exerciseId === exerciseId)
    .sort((a, b) => (a.sessionNumber - b.sessionNumber) || (a.id - b.id));
}
function ultimaSessao(exerciseId) {
  const lista = sessoesDo(exerciseId);
  return lista.length ? lista[lista.length - 1] : null;
}
function ultimaRealizada(exerciseId) {
  const lista = sessoesDo(exerciseId).filter((s) => s.status !== "skipped" && s.reps && s.reps.length);
  return lista.length ? lista[lista.length - 1] : null;
}
function proximoNumero(exerciseId) {
  const lista = sessoesDo(exerciseId);
  return lista.length ? Math.max(...lista.map((s) => s.sessionNumber || 0)) + 1 : 1;
}

// Regra do Thiago: topo da faixa em todas as séries ↑; abaixo do mínimo ↓; senão =.
function sugestao(exercicio, sessao) {
  if (!sessao || !sessao.reps || !sessao.reps.length || sessao.status === "skipped") return null;
  if (sessao.reps.every((r) => r >= exercicio.repMax)) return "up";
  if (sessao.reps.some((r) => r < exercicio.repMin)) return "down";
  return "keep";
}
const DECISAO_TXT = {
  up: "↑ Subir carga", keep: "= Manter carga", down: "↓ Reduzir carga",
  F: "F Falha técnica", X: "X Não realizado", PC: "PC Peso corporal"
};
function fmtCarga(s) {
  if (!s) return "";
  if (s.bodyweight || s.decision === "PC") return "PC";
  if (s.loadKg == null) return "carga não anotada";
  const kg = Number.isInteger(s.loadKg) ? String(s.loadKg) : String(s.loadKg).replace(".", ",");
  return kg + "kg" + (s.perSide ? " c" : "");
}
function fmtSessao(s) {
  if (!s) return "Sem sessões ainda";
  if (s.status === "skipped" || s.decision === "X") return "X · não realizado";
  const reps = s.reps && s.reps.length ? s.reps.join("/") : "reps não anotadas";
  let txt = fmtCarga(s) + " · " + reps;
  const dec = s.decision && DECISAO_TXT[s.decision] ? " · " + DECISAO_TXT[s.decision] : "";
  return txt + dec;
}
function fmtData(iso) {
  if (!iso) return "";
  const p = iso.split("-");
  return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : iso;
}
function esc(txt) {
  return String(txt == null ? "" : txt)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ---------- Renderização ----------
const $ = (sel) => document.querySelector(sel);

function render() {
  renderHero();
  renderBanner();
  renderDias();
  renderExercicios();
  renderProgresso();
  renderDados();
}

function renderHero() {
  const info = diaInfo(diaSelecionado);
  const hoje = new Date();
  $("#hero-data").textContent = hoje.toLocaleDateString("pt-BR",
    { weekday: "long", day: "numeric", month: "long" });
  $("#hero-dia").textContent = info.nome;
  const partes = info.treino.split(" · ");
  $("#hero-foco").textContent = partes.length > 1 ? partes[1] : partes[0];
}

function renderBanner() {
  const el = $("#banner-hoje");
  if (state.sessions.length > 0) { el.innerHTML = ""; return; }
  el.innerHTML = "<p><strong>Versão offline do Treino.</strong> Este aparelho ainda não tem seu histórico: " +
    "vá em <strong>Dados → Importar backup</strong> e selecione o arquivo de backup uma vez para trazer suas sessões. " +
    "Depois disso, tudo fica salvo neste celular e funciona sem internet.</p>" +
    "<button class=\"btn btn-primario\" type=\"button\" id=\"banner-importar\">Ir para Dados e importar</button>";
  $("#banner-importar").addEventListener("click", () => trocarView("dados"));
}

function renderDias() {
  const nav = $("#dias");
  nav.innerHTML = DIAS.map((d) =>
    "<button type=\"button\" class=\"dia-btn" + (d.key === diaSelecionado ? " ativa" : "") +
    (d.key === diaHojeKey() ? " hoje" : "") + "\" data-dia=\"" + d.key + "\">" +
    d.curto + "<small>" + esc(d.treino.split(" · ")[0]) + "</small></button>"
  ).join("");
  nav.querySelectorAll("[data-dia]").forEach((b) =>
    b.addEventListener("click", () => { diaSelecionado = b.dataset.dia; render(); }));
}

function sparkline(exercicio) {
  const pontos = sessoesDo(exercicio.id)
    .filter((s) => s.loadKg != null && s.status !== "skipped")
    .map((s) => s.loadKg);
  if (pontos.length < 2) return "";
  const min = Math.min(...pontos), max = Math.max(...pontos);
  const faixa = max - min || 1;
  const pts = pontos.map((v, i) => [
    (i / (pontos.length - 1)) * 96 + 2,
    48 - ((v - min) / faixa) * 40
  ]);
  const coords = pts.map((pt) => pt[0].toFixed(1) + "," + pt[1].toFixed(1)).join(" ");
  const ultimo = pts[pts.length - 1];
  return "<svg class=\"spark\" viewBox=\"0 0 100 56\" preserveAspectRatio=\"none\" aria-label=\"Evolução de carga\">" +
    "<polyline points=\"" + coords + "\" fill=\"none\" stroke-width=\"2\" vector-effect=\"non-scaling-stroke\"/>" +
    "<circle cx=\"" + ultimo[0].toFixed(1) + "\" cy=\"" + ultimo[1].toFixed(1) + "\" r=\"3\" vector-effect=\"non-scaling-stroke\"/></svg>";
}

function renderExercicios() {
  const wrap = $("#lista-exercicios");
  const info = diaInfo(diaSelecionado);
  if (ehDescanso(diaSelecionado)) {
    const prox = diaInfo(proximoTreinoApos(diaSelecionado));
    wrap.innerHTML = "<div class=\"card descanso-card\">" +
      "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\"/></svg>" +
      "<h3>Dia de descanso</h3>" +
      "<p>Recuperação também é treino. Próximo: <strong>" + prox.nome + " · " + esc(prox.treino) + "</strong>.</p>" +
      "<button type=\"button\" class=\"btn btn-primario btn-grande\" data-ver-proximo=\"" + prox.key + "\">Ver treino de " + prox.nome.toLowerCase() + "</button></div>";
    wrap.querySelector("[data-ver-proximo]").addEventListener("click", (e) => {
      diaSelecionado = e.currentTarget.dataset.verProximo;
      render();
    });
    return;
  }
  const exercicios = state.exercises
    .filter((e) => e.dayKey === diaSelecionado)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  let grupoAtual = null;
  let html = "";
  for (const ex of exercicios) {
    if (ex.groupName !== grupoAtual) {
      grupoAtual = ex.groupName;
      html += "<h3 class=\"grupo-titulo\">" + esc(grupoAtual) + "</h3>";
    }
    const ultima = ultimaSessao(ex.id);
    const feita = ultimaRealizada(ex.id);
    const sug = sugestao(ex, feita);
    const selo = sug ? "<span class=\"selo " + sug + "\">" + DECISAO_TXT[sug].split(" ")[0] + "</span>" : "";
    const sugTxt = sug
      ? "Sugestão pela sua regra: <strong>" + DECISAO_TXT[sug] + "</strong>" +
        (sug === "up" ? " — só com técnica e amplitude mantidas." : ".")
      : "Sem sessão realizada para sugerir progressão.";
    html += "<article class=\"card\">" +
      "<div class=\"ex-cabecalho\"><div>" +
        "<h3 class=\"ex-nome\">" + esc(ex.name) + "</h3>" +
        "<div class=\"ex-meta\">" + ex.targetSets + "x" + ex.repMin + "-" + ex.repMax +
        " · descanso " + esc(ex.restLabel) + (ex.perSide ? " · carga por lado (c)" : "") + "</div>" +
      "</div>" + selo + "</div>" +
      "<p class=\"ultima\">" + (ultima
        ? "S" + ultima.sessionNumber + ": <strong>" + esc(fmtSessao(ultima)) + "</strong>" +
          (ultima.date ? " <span class=\"muted\">(" + fmtData(ultima.date) + ")</span>" : "")
        : "Nenhuma sessão registrada") + "</p>" +
      "<p class=\"sugestao\">" + sugTxt + "</p>" +
      "<div class=\"acoes-linha\">" +
        "<button type=\"button\" class=\"btn btn-primario btn-registrar\" data-registrar=\"" + ex.id + "\">Registrar S" + proximoNumero(ex.id) + "</button>" +
        "<button type=\"button\" class=\"btn\" data-timer=\"" + ex.id + "\" aria-label=\"Cronômetro de descanso de " + esc(ex.restLabel) + "\">" +
        "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"10\"/><polyline points=\"12 6 12 12 16 14\"/></svg>" +
        esc(ex.restLabel) + "</button>" +
        "<button type=\"button\" class=\"btn\" data-historico=\"" + ex.id + "\">Histórico</button>" +
      "</div>";
    if (historicoAberto.has(ex.id)) {
      const lista = sessoesDo(ex.id).slice().reverse();
      html += "<div class=\"historico\"><h4>Histórico</h4>" + sparkline(ex);
      if (!lista.length) html += "<p class=\"vazio\">Nenhuma sessão ainda.</p>";
      for (const s of lista) {
        html += "<div class=\"hist-item\"><div><strong>S" + s.sessionNumber + "</strong> · " + esc(fmtSessao(s)) +
          (s.date ? " <span class=\"muted\">" + fmtData(s.date) + "</span>" : "") +
          (s.note ? "<span class=\"obs\">" + esc(s.note) + "</span>" : "") +
          (s.rawText ? "<span class=\"obs\">Original: " + esc(s.rawText) + "</span>" : "") +
          "</div><button type=\"button\" class=\"btn btn-mini\" data-editar=\"" + ex.id + ":" + s.id + "\">Editar</button></div>";
      }
      html += "</div>";
    }
    html += "</article>";
  }
  wrap.innerHTML = html || "<div class=\"card\"><p class=\"vazio\">Nenhum exercício neste dia.</p></div>";

  wrap.querySelectorAll("[data-registrar]").forEach((b) =>
    b.addEventListener("click", () => abrirForm(Number(b.dataset.registrar), null)));
  wrap.querySelectorAll("[data-timer]").forEach((b) =>
    b.addEventListener("click", () => iniciarTimer(Number(b.dataset.timer))));
  wrap.querySelectorAll("[data-historico]").forEach((b) =>
    b.addEventListener("click", () => {
      const id = Number(b.dataset.historico);
      historicoAberto.has(id) ? historicoAberto.delete(id) : historicoAberto.add(id);
      renderExercicios();
    }));
  wrap.querySelectorAll("[data-editar]").forEach((b) =>
    b.addEventListener("click", () => {
      const [exId, sId] = b.dataset.editar.split(":").map(Number);
      abrirForm(exId, sId);
    }));
}

function renderProgresso() {
  const wrap = $("#progresso-conteudo");
  const grupos = { up: [], keep: [], down: [], sem: [] };
  for (const ex of state.exercises.slice().sort((a, b) => a.sortOrder - b.sortOrder)) {
    const feita = ultimaRealizada(ex.id);
    const sug = sugestao(ex, feita);
    grupos[sug || "sem"].push({ ex, feita });
  }
  function secao(titulo, itens, vazio) {
    let html = "<h3 class=\"grupo-titulo\">" + titulo + " (" + itens.length + ")</h3>";
    if (!itens.length) return html + "<div class=\"card\"><p class=\"vazio\">" + vazio + "</p></div>";
    for (const { ex, feita } of itens) {
      html += "<article class=\"card progresso-item\" data-ir=\"" + ex.dayKey + "\">" +
        "<div class=\"ex-cabecalho\"><div><h3 class=\"ex-nome\">" + esc(ex.name) + "</h3>" +
        "<div class=\"ex-meta\">" + diaInfo(ex.dayKey).nome + " · " + esc(ex.groupName) + " · " +
        ex.targetSets + "x" + ex.repMin + "-" + ex.repMax + "</div></div></div>" +
        "<p class=\"ultima\">" + (feita ? "S" + feita.sessionNumber + ": <strong>" + esc(fmtSessao(feita)) + "</strong>" : "Sem sessão realizada") + "</p></article>";
    }
    return html;
  }
  wrap.innerHTML =
    secao("↑ Prontos para subir", grupos.up, "Nenhum exercício no topo da faixa em todas as séries.") +
    secao("↓ Reduzir carga", grupos.down, "Nenhum exercício abaixo do mínimo da faixa.") +
    secao("= Manter carga", grupos.keep, "Nenhum exercício dentro da faixa.") +
    secao("Sem registro", grupos.sem, "Todos os exercícios já têm registro.");
  wrap.querySelectorAll("[data-ir]").forEach((el) =>
    el.addEventListener("click", () => { diaSelecionado = el.dataset.ir; trocarView("treino"); render(); }));
}

function renderDados() {
  $("#dados-resumo").innerHTML =
    "<strong>" + state.exercises.length + " exercícios</strong> · <strong>" +
    state.sessions.length + " sessões</strong> salvas neste aparelho.";
}

// ---------- Formulário de sessão ----------
function exercicioPorId(id) { return state.exercises.find((e) => e.id === id); }

function montarReps(quantidade, valores) {
  const wrap = $("#f-reps");
  wrap.innerHTML = "";
  for (let i = 0; i < quantidade; i++) {
    const div = document.createElement("div");
    div.className = "rep-campo";
    div.innerHTML = "<span>Série " + (i + 1) + "</span>";
    const input = document.createElement("input");
    input.type = "number"; input.inputMode = "numeric"; input.min = "0"; input.max = "99";
    input.placeholder = "reps";
    if (valores && valores[i] != null) input.value = valores[i];
    input.addEventListener("input", atualizarSugestaoForm);
    const stepper = document.createElement("div");
    stepper.className = "stepper stepper-rep";
    const menos = document.createElement("button");
    menos.type = "button"; menos.className = "step-btn"; menos.textContent = "−";
    menos.setAttribute("aria-label", "Diminuir repetições da série " + (i + 1));
    menos.addEventListener("click", () => {
      input.value = Math.max(0, (Number(input.value) || 0) - 1);
      atualizarSugestaoForm();
    });
    const mais = document.createElement("button");
    mais.type = "button"; mais.className = "step-btn"; mais.textContent = "+";
    mais.setAttribute("aria-label", "Aumentar repetições da série " + (i + 1));
    mais.addEventListener("click", () => {
      input.value = Math.min(99, (Number(input.value) || 0) + 1);
      atualizarSugestaoForm();
    });
    stepper.append(menos, input, mais);
    div.appendChild(stepper);
    wrap.appendChild(div);
  }
}
function repsDoForm() {
  return Array.from($("#f-reps").querySelectorAll("input"))
    .map((i) => (i.value === "" ? null : Number(i.value)));
}
function atualizarSugestaoForm() {
  if (!editando) return;
  const ex = exercicioPorId(editando.exerciseId);
  const reps = repsDoForm().filter((r) => r != null);
  const sug = reps.length ? sugestao(ex, { reps, status: "done" }) : null;
  $("#f-sugestao").textContent = sug
    ? "Pela sua regra (" + ex.repMin + "-" + ex.repMax + "): " + DECISAO_TXT[sug] +
      (sug === "up" ? " — só com técnica e amplitude mantidas." : ".")
    : "";
}

let decisaoSelecionada = "";
let porLadoSelecionado = false;
let pcSelecionado = false;
let naoRealizadoSelecionado = false;
function pintarDecisao() {
  document.querySelectorAll("#f-decisao-botoes .decisao").forEach((b) => {
    const ativa = b.dataset.decisao === decisaoSelecionada;
    b.classList.toggle("ativa", ativa);
    b.setAttribute("aria-pressed", ativa ? "true" : "false");
  });
  $("#f-decisao-auto").textContent = decisaoSelecionada
    ? "Decisão: " + DECISAO_TXT[decisaoSelecionada] + "."
    : "Auto: decisão pela sua regra de progressão.";
}
function pintarToggles() {
  const pl = $("#f-porlado"), pc = $("#f-pc");
  pl.classList.toggle("ativa", porLadoSelecionado);
  pl.setAttribute("aria-pressed", porLadoSelecionado ? "true" : "false");
  pc.classList.toggle("ativa", pcSelecionado);
  pc.setAttribute("aria-pressed", pcSelecionado ? "true" : "false");
}
document.querySelectorAll("#f-decisao-botoes .decisao").forEach((b) =>
  b.addEventListener("click", () => {
    decisaoSelecionada = b.dataset.decisao;
    pintarDecisao();
  }));
function pintarRealizado() {
  document.querySelectorAll("[data-realizado]").forEach((b) => {
    const ativa = (b.dataset.realizado === "nao") === naoRealizadoSelecionado;
    b.classList.toggle("ativa", ativa);
    b.setAttribute("aria-pressed", ativa ? "true" : "false");
  });
  $("#form-campos").classList.toggle("form-desativado", naoRealizadoSelecionado);
}
document.querySelectorAll("[data-realizado]").forEach((b) =>
  b.addEventListener("click", () => {
    naoRealizadoSelecionado = b.dataset.realizado === "nao";
    pintarRealizado();
  }));
$("#f-porlado").addEventListener("click", () => { porLadoSelecionado = !porLadoSelecionado; pintarToggles(); });
$("#f-pc").addEventListener("click", () => { pcSelecionado = !pcSelecionado; pintarToggles(); });
document.querySelectorAll("[data-carga-delta]").forEach((b) =>
  b.addEventListener("click", () => {
    const campo = $("#f-carga");
    const atual = Number(String(campo.value).replace(",", ".")) || 0;
    campo.value = Math.max(0, Math.round((atual + Number(b.dataset.cargaDelta)) * 10) / 10);
  }));

function abrirForm(exerciseId, sessionId) {
  const ex = exercicioPorId(exerciseId);
  const sessao = sessionId ? state.sessions.find((s) => s.id === sessionId) : null;
  editando = { exerciseId, sessionId };
  const numero = sessao ? sessao.sessionNumber : proximoNumero(exerciseId);
  $("#sheet-titulo").textContent = (sessao ? "Editar" : "Registrar") + " S" + numero;
  $("#form-exercicio").textContent = ex.name + " · " + ex.targetSets + "x" + ex.repMin + "-" + ex.repMax +
    " · descanso " + ex.restLabel;
  const base = sessao || ultimaRealizada(exerciseId);
  $("#f-carga").value = sessao && sessao.loadKg != null ? sessao.loadKg
    : (!sessao && base && base.loadKg != null ? base.loadKg : "");
  porLadoSelecionado = sessao ? !!sessao.perSide : ex.perSide;
  pcSelecionado = sessao ? !!sessao.bodyweight : false;
  pintarToggles();
  $("#f-data").value = sessao && sessao.date ? sessao.date : new Date().toISOString().slice(0, 10);
  naoRealizadoSelecionado = !!(sessao && (sessao.status === "skipped" || sessao.decision === "X"));
  pintarRealizado();
  if (sessao && sessao.decision === "PC") pcSelecionado = true;
  pintarToggles();
  decisaoSelecionada = sessao && ["up", "keep", "down", "F"].includes(sessao.decision)
    ? sessao.decision : "";
  pintarDecisao();
  $("#f-obs").value = sessao && sessao.note ? sessao.note : "";
  $("#f-apagar").hidden = !sessao;
  const qtd = sessao && sessao.reps && sessao.reps.length ? sessao.reps.length : ex.targetSets;
  montarReps(qtd, sessao ? sessao.reps : null);
  atualizarSugestaoForm();
  $("#sheet-backdrop").hidden = false;
  document.body.style.overflow = "hidden";
}
function fecharForm() {
  $("#sheet-backdrop").hidden = true;
  document.body.style.overflow = "";
  editando = null;
}

$("#sheet-fechar").addEventListener("click", fecharForm);
$("#sheet-cancelar").addEventListener("click", fecharForm);
$("#sheet-backdrop").addEventListener("click", (e) => {
  if (e.target === e.currentTarget) fecharForm();
});
$("#f-add-serie").addEventListener("click", () => {
  const valores = repsDoForm();
  if (valores.length < 8) montarReps(valores.length + 1, valores);
  atualizarSugestaoForm();
});
$("#f-rem-serie").addEventListener("click", () => {
  const valores = repsDoForm();
  if (valores.length > 1) montarReps(valores.length - 1, valores);
  atualizarSugestaoForm();
});

$("#form-sessao").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!editando) return;
  const ex = exercicioPorId(editando.exerciseId);
  const decisaoSel = decisaoSelecionada;
  const pc = pcSelecionado;
  const naoRealizado = naoRealizadoSelecionado;
  const reps = naoRealizado ? [] : repsDoForm().filter((r) => r != null);
  const cargaRaw = $("#f-carga").value.replace(",", ".");
  const carga = pc || naoRealizado || cargaRaw === "" ? null : Number(cargaRaw);
  let decisao = naoRealizado ? "X" : (decisaoSel || null);
  if (!decisao && reps.length) decisao = sugestao(ex, { reps, status: "done" });
  if (pc && !decisao) decisao = "PC";

  const dados = {
    exerciseId: ex.id,
    loadKg: carga,
    perSide: porLadoSelecionado,
    bodyweight: pc,
    reps,
    decision: decisao,
    status: naoRealizado ? "skipped" : (reps.length ? "done" : "partial"),
    date: $("#f-data").value || null,
    note: $("#f-obs").value.trim() || null
  };

  if (editando.sessionId) {
    const s = state.sessions.find((x) => x.id === editando.sessionId);
    Object.assign(s, dados);
  } else {
    const novoId = state.sessions.length ? Math.max(...state.sessions.map((s) => s.id || 0)) + 1 : 1;
    state.sessions.push(Object.assign(
      { id: novoId, sessionNumber: proximoNumero(ex.id), rawText: null }, dados));
  }
  saveState();
  fecharForm();
  render();
});

$("#f-apagar").addEventListener("click", () => {
  if (!editando || !editando.sessionId) return;
  if (!confirm("Apagar esta sessão? Isso não tem desfazer.")) return;
  state.sessions = state.sessions.filter((s) => s.id !== editando.sessionId);
  saveState();
  fecharForm();
  render();
});

// ---------- Cronômetro de descanso ----------
const timer = { restante: 0, total: 0, intervalo: null, pausado: false, nome: "" };
function fmtTempo(seg) {
  const m = Math.floor(seg / 60), s = seg % 60;
  return m + ":" + String(s).padStart(2, "0");
}
function pintarTimer() {
  $("#timer-nome").textContent = timer.nome;
  $("#timer-tempo").textContent = fmtTempo(Math.max(0, timer.restante));
  $("#timer-progresso").style.width =
    (timer.total ? Math.max(0, (timer.restante / timer.total) * 100) : 0) + "%";
  $("#timer-pausar").textContent = timer.pausado ? "Continuar" : "Pausar";
  $("#timer").classList.toggle("fim", timer.restante <= 0);
}
function iniciarTimer(exerciseId) {
  const ex = exercicioPorId(exerciseId);
  timer.nome = "Descanso · " + ex.name;
  timer.total = timer.restante = ex.restSeconds;
  timer.pausado = false;
  $("#timer").hidden = false;
  clearInterval(timer.intervalo);
  pintarTimer();
  timer.intervalo = setInterval(() => {
    if (timer.pausado) return;
    timer.restante -= 1;
    pintarTimer();
    if (timer.restante <= 0) {
      clearInterval(timer.intervalo);
      timer.restante = 0;
      pintarTimer();
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.frequency.value = 880; gain.gain.value = 0.15;
        osc.start(); osc.stop(ctx.currentTime + 0.5);
      } catch (err) { /* sem som, tudo bem */ }
    }
  }, 1000);
}
$("#timer-pausar").addEventListener("click", () => { timer.pausado = !timer.pausado; pintarTimer(); });
$("#timer-mais").addEventListener("click", () => {
  timer.restante += 30; timer.total += 30; timer.pausado = false; pintarTimer();
});
$("#timer-fechar").addEventListener("click", () => {
  clearInterval(timer.intervalo);
  $("#timer").hidden = true;
});

// ---------- Backup: exportar / importar / copiar ----------
function montarBackup() {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    exercises: state.exercises,
    sessions: state.sessions
  };
}
function validarBackup(obj) {
  if (!obj || !Array.isArray(obj.exercises) || !Array.isArray(obj.sessions)) {
    throw new Error("Arquivo não reconhecido como backup do Treino.");
  }
  if (obj.app && obj.app !== BACKUP_APP) throw new Error("Backup de outro aplicativo.");
  for (const ex of obj.exercises) {
    if (ex.id == null || !ex.name || !ex.dayKey) throw new Error("Exercício inválido no backup.");
  }
  for (const s of obj.sessions) {
    if (s.exerciseId == null || s.sessionNumber == null) throw new Error("Sessão inválida no backup.");
    if (!Array.isArray(s.reps)) s.reps = [];
  }
  return obj;
}

$("#btn-exportar").addEventListener("click", async () => {
  const texto = JSON.stringify(montarBackup(), null, 2);
  const nome = "treino-backup-" + new Date().toISOString().slice(0, 10) + ".json";
  const arquivo = new File([texto], nome, { type: "application/json" });
  if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo], title: "Backup do Treino" }); return; }
    catch (e) { if (e && e.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(new Blob([texto], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url; a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  $("#dados-msg").textContent = "Backup exportado: " + nome;
});

$("#input-importar").addEventListener("change", async (e) => {
  const arquivo = e.target.files[0];
  e.target.value = "";
  if (!arquivo) return;
  try {
    const obj = validarBackup(JSON.parse(await arquivo.text()));
    const ok = confirm(
      "Importar " + obj.exercises.length + " exercícios e " + obj.sessions.length +
      " sessões?\n\nIsso substitui os dados atuais deste aparelho (" +
      state.sessions.length + " sessões).");
    if (!ok) return;
    state = { version: BACKUP_VERSION, exercises: obj.exercises, sessions: obj.sessions };
    saveState();
    render();
    $("#dados-msg").textContent = "Backup importado: " + obj.sessions.length + " sessões neste aparelho.";
  } catch (err) {
    $("#dados-msg").textContent = "Não consegui importar: " + err.message;
  }
});

function historicoTexto() {
  const linhas = ["#Treino", ""];
  for (const dia of DIAS) {
    linhas.push(dia.nome.toUpperCase() + " | " + dia.treino.toUpperCase(), "");
    if (ehDescanso(dia.key)) continue;
    let grupo = null;
    const exercicios = state.exercises.filter((e) => e.dayKey === dia.key)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    for (const ex of exercicios) {
      if (ex.groupName !== grupo) { grupo = ex.groupName; linhas.push(grupo.toUpperCase()); }
      linhas.push(ex.name + " | " + ex.targetSets + "x" + ex.repMin + "-" + ex.repMax + " | " + ex.restLabel);
      for (const s of sessoesDo(ex.id)) {
        if (s.status === "skipped" || s.decision === "X") { linhas.push("S" + s.sessionNumber + ": não"); continue; }
        const reps = s.reps && s.reps.length ? " " + s.reps.join("/") : "";
        const dec = s.decision === "up" ? " - SUBIR"
          : s.decision === "keep" ? " ="
          : s.decision === "down" ? " ↓"
          : s.decision ? " " + s.decision : "";
        linhas.push("S" + s.sessionNumber + ": " + fmtCarga(s) + reps + dec +
          (s.note ? " (" + s.note + ")" : ""));
      }
      linhas.push("");
    }
  }
  return linhas.join("\n");
}
$("#btn-copiar").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(historicoTexto());
    $("#dados-msg").textContent = "Histórico copiado em texto, no formato do bloco de notas.";
  } catch (e) {
    $("#dados-msg").textContent = "Não consegui copiar automaticamente neste navegador.";
  }
});

$("#btn-reset").addEventListener("click", () => {
  if (!confirm("Apagar todas as sessões deste aparelho e voltar à estrutura inicial? Exporte um backup antes se quiser guardar o histórico.")) return;
  state = { version: BACKUP_VERSION, exercises: seedExercises(), sessions: [] };
  saveState();
  render();
  $("#dados-msg").textContent = "Dados apagados. Estrutura inicial restaurada.";
});

// ---------- Navegação e inicialização ----------
function trocarView(nome) {
  document.querySelectorAll(".view").forEach((v) => { v.hidden = v.id !== "view-" + nome; });
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("ativa", t.dataset.view === nome));
  window.scrollTo({ top: 0 });
}
document.querySelectorAll(".tab").forEach((t) =>
  t.addEventListener("click", () => trocarView(t.dataset.view)));

function atualizarBadgeOffline() {
  $("#badge-offline").hidden = navigator.onLine;
}
window.addEventListener("online", atualizarBadgeOffline);
window.addEventListener("offline", atualizarBadgeOffline);
atualizarBadgeOffline();
render();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => { /* segue sem offline */ });
  });
}
