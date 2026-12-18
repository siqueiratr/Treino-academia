"use strict";
/* Treino na academia — PWA offline.
   Dados salvos no aparelho (localStorage). O código traz só a estrutura
   da divisão/exercícios; o histórico entra por Importar backup (Guia → Dados e configurações). */

const STORAGE_KEY = "treino-na-academia-v1";
const BACKUP_APP = "treino-na-academia";
const BACKUP_VERSION = 3;
const PROGRAM_START_DEFAULT = "2026-11-02"; // Semana 1 do programa do Thiago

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

const SETTINGS_PADRAO = {
  autoRest: true,        // cronômetro de descanso começa ao salvar a sessão
  autoIncrease: true,    // pré-preenche o aumento de carga (só com topo 2/2)
  incrementMode: "auto", // "auto" (2,5 ou 1 conforme a carga) | "2.5" | "1"
  autoScrollNext: true,  // rola até o próximo exercício pendente ao salvar
  timerAlerts: true      // som e vibração quando o descanso termina
};
function normalizarSettings(cfg) {
  const c = cfg && typeof cfg === "object" ? cfg : {};
  return {
    autoRest: c.autoRest !== false,
    autoIncrease: c.autoIncrease !== false,
    incrementMode: ["auto", "2.5", "1"].includes(String(c.incrementMode)) ? String(c.incrementMode) : "auto",
    autoScrollNext: c.autoScrollNext !== false,
    timerAlerts: c.timerAlerts !== false
  };
}
function daySettingsPadrao() {
  const out = {};
  for (const d of DIAS) out[d.key] = { focus: d.treino, rest: d.key === "qua" || d.key === "dom" };
  return out;
}
function normalizarDaySettings(cfg) {
  const padrao = daySettingsPadrao();
  const c = cfg && typeof cfg === "object" ? cfg : {};
  for (const d of DIAS) {
    const v = c[d.key];
    if (v && typeof v === "object") {
      padrao[d.key] = {
        focus: typeof v.focus === "string" && v.focus.trim() ? v.focus.trim() : padrao[d.key].focus,
        rest: typeof v.rest === "boolean" ? v.rest : padrao[d.key].rest
      };
    }
  }
  return padrao;
}
function estadoVazio() {
  return { version: BACKUP_VERSION, exercises: seedExercises(), sessions: [], weights: [], weightGoalKg: null, programStart: PROGRAM_START_DEFAULT, settings: normalizarSettings(null), daySettings: daySettingsPadrao() };
}
function dataValidaISO(iso) {
  if (!iso || typeof iso !== "string") return false;
  const p = iso.split("-").map(Number);
  if (p.length !== 3 || p.some(isNaN)) return false;
  const d = new Date(p[0], p[1] - 1, p[2]);
  return d.getFullYear() === p[0] && d.getMonth() === p[1] - 1 && d.getDate() === p[2];
}
function normalizarEstado(obj) {
  // Retrocompatível: estados/backups antigos podem não ter weights/weightGoalKg/programStart.
  if (!Array.isArray(obj.weights)) obj.weights = [];
  obj.weights = obj.weights
    .filter((w) => w && w.date && Number(w.kg) > 0)
    .map((w, i) => ({ id: w.id != null ? Number(w.id) : i + 1, date: w.date, kg: Number(w.kg), note: w.note || null }));
  obj.weightGoalKg = Number(obj.weightGoalKg) > 0 ? Number(obj.weightGoalKg) : null;
  obj.programStart = dataValidaISO(obj.programStart) ? obj.programStart : PROGRAM_START_DEFAULT;
  obj.settings = normalizarSettings(obj.settings);
  obj.daySettings = normalizarDaySettings(obj.daySettings);
  // IDs sempre numéricos: backups de outras versões podem trazer IDs como texto,
  // o que quebrava buscas com === e fazia edições "não salvarem".
  obj.exercises.forEach((e, i) => {
    e.id = Number(e.id);
    e.targetSets = Number(e.targetSets) || 3;
    e.repMin = Number(e.repMin) || 1;
    e.repMax = Number(e.repMax) || e.repMin;
    e.restSeconds = Number(e.restSeconds) || 90;
    e.sortOrder = Number(e.sortOrder != null ? e.sortOrder : i);
    e.perSide = !!e.perSide;
  });
  obj.sessions.forEach((s, i) => {
    s.id = s.id != null ? Number(s.id) : i + 1;
    s.exerciseId = Number(s.exerciseId);
    s.sessionNumber = Number(s.sessionNumber) || 1;
    if (!Array.isArray(s.reps)) s.reps = [];
  });
  obj.version = BACKUP_VERSION;
  return obj;
}
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.exercises) && Array.isArray(parsed.sessions)) {
        const normalizado = normalizarEstado(parsed);
        // Persiste a migração (ex.: daySettings novo) para o aparelho já ficar atualizado.
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizado)); } catch (e) {}
        return normalizado;
      }
    }
  } catch (e) { /* dados corrompidos: volta ao seed */ }
  return estadoVazio();
}

function saveState() {
  // Salva e confere a escrita: se o aparelho recusar (armazenamento cheio etc.),
  // quem chamou pode avisar em vez de fingir que salvou.
  try {
    const texto = JSON.stringify(state);
    localStorage.setItem(STORAGE_KEY, texto);
    return localStorage.getItem(STORAGE_KEY) === texto;
  } catch (e) {
    return false;
  }
}
let toastTimer = null;
function mostrarToast(msg) {
  const el = document.querySelector("#toast");
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

function diaHojeKey() {
  return ["dom", "seg", "ter", "qua", "qui", "sex", "sab"][new Date().getDay()];
}
function diaConfig(key) {
  const cfg = state && state.daySettings ? state.daySettings[key] : null;
  if (cfg) return cfg;
  const d = DIAS.find((x) => x.key === key);
  return { focus: d ? d.treino : "", rest: key === "qua" || key === "dom" };
}
function ehDescanso(key) { return !!diaConfig(key).rest; }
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
function diaInfo(key) {
  const d = DIAS.find((x) => x.key === key);
  const cfg = diaConfig(key);
  return Object.assign({}, d, { treino: cfg.focus, rest: cfg.rest });
}

// ---------- Exercícios repetidos em dias diferentes = mesmo exercício ----------
// Vínculo por nome normalizado: minúsculas, sem acentos, espaços únicos e
// sentado/sentada tratados como o mesmo. Nomes parecidos mas distintos
// (ex.: "Rosca direta" x "Rosca direta barra W") NÃO se vinculam.
function chaveNome(nome) {
  return String(nome || "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\bsentada\b/g, "sentado")
    .replace(/\s+/g, " ")
    .trim();
}
function exerciciosVinculados(ex) {
  if (!ex) return [];
  const chave = chaveNome(ex.name);
  return state.exercises.filter((e) => chaveNome(e.name) === chave);
}
function idsVinculados(exerciseId) {
  const ex = exercicioPorId(exerciseId);
  return ex ? exerciciosVinculados(ex).map((e) => Number(e.id)) : [Number(exerciseId)];
}
function ordemDia(dayKey) {
  const i = DIAS.findIndex((d) => d.key === dayKey);
  return i < 0 ? 99 : i;
}
// Data efetiva de uma sessão: a data real, se houver; sessões antigas sem data
// (bloco de notas) são datadas pelo número S do SEU dia: Semana 1 começa em
// state.programStart (segunda 02/11/2026), então S1 seg = 02/11, S1 sex = 06/11,
// S7 seg = 14/12, S7 sex = 18/12. Seg e Sex da mesma semana S caem na MESMA
// semana do programa — nunca viram "mais uma semana".
function dataEfetivaSessao(sessao) {
  if (sessao.date) return parseData(sessao.date);
  const ex = exercicioPorId(sessao.exerciseId);
  const ini = inicioPrograma();
  const d = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate());
  d.setDate(d.getDate() + ((Number(sessao.sessionNumber) || 1) - 1) * 7 + (ex ? ordemDia(ex.dayKey) : 0));
  return d;
}
function semanaSessao(sessao) {
  return semanaProgramaDe(dataEfetivaSessao(sessao));
}
// Ordem cronológica do histórico combinado: por data efetiva (semana do
// programa e dia da semana), desempate pelo id.
function ordenarSessoes(a, b) {
  const da = dataEfetivaSessao(a), db = dataEfetivaSessao(b);
  if (da && db && da.getTime() !== db.getTime()) return da.getTime() - db.getTime();
  return (a.id || 0) - (b.id || 0);
}
function sessoesDo(exerciseId) {
  const ids = new Set(idsVinculados(exerciseId));
  return state.sessions
    .filter((s) => ids.has(Number(s.exerciseId)))
    .sort(ordenarSessoes);
}
// Número S é POR DIA/ocorrência: Seg S7 e Sex S7 coexistem na Semana 7.
// O número gravado na sessão (sessionNumber) é o do dia em que ela foi feita.
function numeroExibicao(sessao) {
  return Number(sessao.sessionNumber) || 1;
}
// Rótulo da sessão: exercícios vinculados mostram o dia ("Seg S7", "Sex S7").
function rotuloSessao(sessao) {
  const ex = exercicioPorId(sessao.exerciseId);
  const prefixo = ex && exerciciosVinculados(ex).length > 1 ? diaInfo(ex.dayKey).curto + " " : "";
  return prefixo + "S" + numeroExibicao(sessao);
}
function ultimaSessao(exerciseId) {
  const lista = sessoesDo(exerciseId);
  return lista.length ? lista[lista.length - 1] : null;
}
function ultimaRealizada(exerciseId) {
  const lista = sessoesDo(exerciseId).filter((s) => s.status !== "skipped" && s.reps && s.reps.length);
  return lista.length ? lista[lista.length - 1] : null;
}
// Próximo S é do DIA atual: maior S já registrado naquele dia + 1.
function proximoNumero(exerciseId) {
  const proprias = state.sessions.filter((s) => Number(s.exerciseId) === Number(exerciseId));
  return proprias.length ? Math.max(...proprias.map((s) => Number(s.sessionNumber) || 0)) + 1 : 1;
}
// Um representante por exercício vinculado (para estatísticas sem duplicar).
function exerciciosCanonicos() {
  const vistos = new Map();
  for (const ex of state.exercises.slice().sort((a, b) => a.sortOrder - b.sortOrder)) {
    const chave = chaveNome(ex.name);
    if (!vistos.has(chave)) vistos.set(chave, ex);
  }
  return Array.from(vistos.values());
}
function diasVinculadosTxt(ex) {
  return exerciciosVinculados(ex)
    .slice().sort((a, b) => ordemDia(a.dayKey) - ordemDia(b.dayKey))
    .map((e) => diaInfo(e.dayKey).nome)
    .join(" · ");
}

// Regra do Thiago (revisada): bater o topo da faixa em todas as séries UMA vez
// não basta para subir — precisa confirmar em DUAS sessões seguidas no topo,
// na mesma carga, para virar ↑. Abaixo do mínimo ↓; dentro da faixa =.
function atingiuTopo(exercicio, sessao) {
  return !!(sessao && sessao.reps && sessao.reps.length && sessao.status !== "skipped" &&
    sessao.reps.every((r) => Number(r) >= exercicio.repMax));
}
function abaixoDoMinimo(exercicio, sessao) {
  return !!(sessao && sessao.reps && sessao.reps.length &&
    sessao.reps.some((r) => Number(r) < exercicio.repMin));
}
function mesmaCarga(a, b) {
  if (!a || !b) return false;
  const la = a.loadKg == null ? null : Number(a.loadKg);
  const lb = b.loadKg == null ? null : Number(b.loadKg);
  return la === lb && !!a.perSide === !!b.perSide && !!a.bodyweight === !!b.bodyweight;
}
// Estado de progressão de uma sessão candidata (nova, em edição ou já gravada):
// confirmacao 2 = topo confirmado (↑); 1 = topo aguardando confirmação (=);
// 0 = sem topo. A sessão anterior considerada é a realizada imediatamente
// anterior no histórico unificado (todos os dias do mesmo exercício).
function estadoProgressao(exercicio, candidata) {
  if (!candidata || !candidata.reps || !candidata.reps.length || candidata.status === "skipped") {
    return { decisao: null, confirmacao: 0 };
  }
  if (abaixoDoMinimo(exercicio, candidata)) return { decisao: "down", confirmacao: 0 };
  if (!atingiuTopo(exercicio, candidata)) return { decisao: "keep", confirmacao: 0 };
  const realizadas = sessoesDo(exercicio.id)
    .filter((x) => x.status !== "skipped" && x.reps && x.reps.length);
  let anterior = null;
  if (candidata.id != null) {
    const i = realizadas.findIndex((x) => Number(x.id) === Number(candidata.id));
    anterior = i > 0 ? realizadas[i - 1] : (i === 0 ? null : realizadas[realizadas.length - 1] || null);
    if (i < 0) anterior = realizadas[realizadas.length - 1] || null;
  } else {
    anterior = realizadas[realizadas.length - 1] || null;
  }
  if (anterior && atingiuTopo(exercicio, anterior) && mesmaCarga(anterior, candidata)) {
    return { decisao: "up", confirmacao: 2 };
  }
  return { decisao: "keep", confirmacao: 1 };
}
function sugestao(exercicio, sessao) {
  return estadoProgressao(exercicio, sessao).decisao;
}
// Confirmação atual do exercício (para card/estatísticas/incremento):
// 2 se as duas últimas sessões realizadas bateram o topo na mesma carga.
function confirmacaoAtual(exercicio) {
  const feita = ultimaRealizada(exercicio.id);
  return feita ? estadoProgressao(exercicio, feita).confirmacao : 0;
}
function txtConfirmacao(conf) {
  if (conf === 2) return "topo confirmado 2/2";
  if (conf === 1) return "topo 1/2 — confirme na próxima para subir";
  return "";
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

// ---------- Datas, volume e peso ----------
function hojeISO() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function parseData(iso) {
  if (!iso) return null;
  const p = iso.split("-").map(Number);
  return p.length === 3 ? new Date(p[0], p[1] - 1, p[2]) : null;
}
function diasEntre(a, b) { return Math.round((b - a) / 86400000); }
function inicioSemana(data) {
  const d = new Date(data.getFullYear(), data.getMonth(), data.getDate());
  const dia = (d.getDay() + 6) % 7; // segunda = 0
  d.setDate(d.getDate() - dia);
  return d;
}
// ---------- Semanas do programa (Semana 1 começa em state.programStart) ----------
function inicioPrograma() {
  return parseData(state.programStart) || parseData(PROGRAM_START_DEFAULT);
}
function semanaProgramaDe(data) {
  if (!data) return null;
  const diff = diasEntre(inicioPrograma(), data);
  return diff < 0 ? 0 : Math.floor(diff / 7) + 1; // 0 = antes da Semana 1
}
function faixaSemanaPrograma(n) {
  const ini = inicioPrograma();
  ini.setDate(ini.getDate() + (n - 1) * 7);
  const fim = new Date(ini); fim.setDate(fim.getDate() + 6);
  return { ini, fim };
}
function semanaAtualPrograma() {
  const n = semanaProgramaDe(parseData(hojeISO()));
  return n && n > 0 ? n : 1;
}
function fmtDataCurta(d) {
  return String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0") + "/" + d.getFullYear();
}
function sessoesFeitas() {
  return state.sessions.filter((s) => s.status !== "skipped" && s.reps && s.reps.length);
}
function sessoesDaSemanaPrograma(n) {
  // Inclui sessões sem data, posicionadas pela semana do seu número S.
  return sessoesFeitas().filter((s) => semanaSessao(s) === n);
}
function fmtKg(v) {
  if (v == null || isNaN(v)) return "—";
  return (Math.round(v * 10) / 10).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " kg";
}
function fmtVolume(v) {
  return Math.round(v).toLocaleString("pt-BR") + " kg";
}
// Volume de uma sessão: carga × reps (carga por lado conta ×2). Peso corporal não entra.
function volumeSessao(s) {
  if (!s || s.loadKg == null || s.status === "skipped" || !s.reps || !s.reps.length) return 0;
  const reps = s.reps.reduce((a, r) => a + (Number(r) || 0), 0);
  return s.loadKg * reps * (s.perSide ? 2 : 1);
}
function volumeEntre(inicio, fim) {
  return sessoesFeitas()
    .filter((s) => { const d = dataEfetivaSessao(s); return d && d >= inicio && d <= fim; })
    .reduce((a, s) => a + volumeSessao(s), 0);
}
function pesosOrdenados() {
  return state.weights.slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id);
}
function ultimoPeso() {
  const lista = pesosOrdenados();
  return lista.length ? lista[lista.length - 1] : null;
}
function mediaMovel7(peso) {
  const fim = parseData(peso.date);
  const ini = new Date(fim); ini.setDate(ini.getDate() - 6);
  const janela = pesosOrdenados().filter((w) => { const d = parseData(w.date); return d >= ini && d <= fim; });
  return janela.length ? janela.reduce((a, w) => a + w.kg, 0) / janela.length : peso.kg;
}
function variacaoPeso(dias) {
  const lista = pesosOrdenados();
  if (lista.length < 2) return null;
  const ultimo = lista[lista.length - 1];
  const alvo = parseData(ultimo.date); alvo.setDate(alvo.getDate() - dias);
  let ref = null;
  for (const w of lista) { if (parseData(w.date) <= alvo) ref = w; }
  if (!ref || ref === ultimo) return null;
  return ultimo.kg - ref.kg;
}
function fmtVariacao(v) {
  if (v == null) return "";
  const sinal = v > 0 ? "+" : "";
  return sinal + (Math.round(v * 10) / 10).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " kg";
}

// ---------- Renderização ----------
const $ = (sel) => document.querySelector(sel);

function render() {
  renderHero();
  renderBanner();
  renderPesoHoje();
  renderDias();
  renderExercicios();
  renderProgresso();
  renderPeso();
  renderDados();
}

// Data do dia exibido na semana atual (segunda = início da semana do programa).
function dataDoDiaNaSemana(key) {
  const hoje = parseData(hojeISO());
  const seg = inicioSemana(hoje);
  const d = new Date(seg.getFullYear(), seg.getMonth(), seg.getDate());
  d.setDate(d.getDate() + ordemDia(key));
  return d;
}
function focoAbreviado(info) {
  if (info.rest) return "desc.";
  const f = chaveNome(info.treino || "");
  if (f.startsWith("superior")) return "sup.";
  if (f.startsWith("pernas")) return "pernas";
  if (f.startsWith("descanso")) return "desc.";
  const palavra = f.split(" ")[0] || "";
  return palavra.length > 7 ? palavra.slice(0, 6) + "." : palavra;
}
function renderHero() {
  const info = diaInfo(diaSelecionado);
  const data = dataDoDiaNaSemana(diaSelecionado);
  const dataTxt = data.toLocaleDateString("pt-BR",
    { weekday: "long", day: "numeric", month: "long" });
  $("#hero-data").textContent = (diaSelecionado === diaHojeKey() ? "Hoje · " : "") + dataTxt;
  $("#hero-dia").textContent = info.nome;
  $("#hero-foco").textContent = info.rest ? "Descanso" : info.treino;
  if (info.rest) {
    const prox = diaInfo(proximoTreinoApos(diaSelecionado));
    $("#hero-sub").textContent = "Dia de descanso · próximo treino: " + prox.nome.toLowerCase();
  } else {
    const n = state.exercises.filter((e) => e.dayKey === diaSelecionado).length;
    $("#hero-sub").textContent = n + (n === 1 ? " exercício" : " exercícios");
  }
}

function renderBanner() {
  const el = $("#banner-hoje");
  if (state.sessions.length > 0) { el.innerHTML = ""; return; }
  el.innerHTML = "<p><strong>Versão offline do Treino.</strong> Este aparelho ainda não tem seu histórico: " +
    "vá em <strong>Guia → Dados e configurações → Importar backup</strong> e selecione o arquivo de backup uma vez para trazer suas sessões. " +
    "Depois disso, tudo fica salvo neste celular e funciona sem internet.</p>" +
    "<button class=\"btn btn-primario\" type=\"button\" id=\"banner-importar\">Ir para o Guia e importar</button>";
  $("#banner-importar").addEventListener("click", () => trocarView("guia"));
}

const ICONE_BALANCA = "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 3v3\"/><path d=\"M5 21a9 9 0 1 1 14 0z\"/><path d=\"M12 12l3.5-3.5\"/></svg>";
function renderPesoHoje() {
  const el = $("#peso-hoje");
  const ultimo = ultimoPeso();
  const hoje = hojeISO();
  const deHoje = ultimo && ultimo.date === hoje ? ultimo : null;
  el.innerHTML = "<button type=\"button\" class=\"btn-peso-inline\" id=\"btn-peso-hoje\">" +
    ICONE_BALANCA + "<span>Registrar peso</span>" +
    (deHoje ? "<strong>" + fmtKg(deHoje.kg) + "</strong>" : "") + "</button>";
  $("#btn-peso-hoje").addEventListener("click", () =>
    abrirPeso(deHoje ? deHoje.id : null));
}

function renderDias() {
  const nav = $("#dias");
  nav.innerHTML = DIAS.map((d) => {
    const info = diaInfo(d.key);
    return "<button type=\"button\" class=\"dia-btn" + (d.key === diaSelecionado ? " ativa" : "") +
    (d.key === diaHojeKey() ? " hoje" : "") + "\" data-dia=\"" + d.key + "\" aria-label=\"" +
    d.nome + (info.rest ? " · descanso" : " · " + esc(info.treino)) + "\">" +
    "<span class=\"dia-curto\">" + d.curto.toUpperCase() + "</span><small>" + esc(focoAbreviado(info)) + "</small></button>";
  }).join("");
  nav.querySelectorAll("[data-dia]").forEach((b) =>
    b.addEventListener("click", () => { diaSelecionado = b.dataset.dia; render(); }));
}

function sparkline(exercicio) {
  const sessoes = sessoesDo(exercicio.id)
    .filter((s) => s.loadKg != null && s.status !== "skipped");
  if (sessoes.length < 2) return "";
  const valores = sessoes.map((s) => s.loadKg);
  const min = Math.min(...valores), max = Math.max(...valores);
  const faixa = max - min || 1;
  const W = 320, X0 = 10, X1 = W - 10, Y0 = 8, Y1 = 38;
  const pts = sessoes.map((s, i) => [
    X0 + (i / (sessoes.length - 1)) * (X1 - X0),
    Y1 - ((s.loadKg - min) / faixa) * (Y1 - Y0)
  ]);
  const coords = pts.map((pt) => pt[0].toFixed(1) + "," + pt[1].toFixed(1)).join(" ");
  const ultimo = pts[pts.length - 1];
  const passo = sessoes.length <= 8 ? 1 : Math.ceil(sessoes.length / 8);
  const rotulos = sessoes.map((s, i) => {
    if (i % passo !== 0 && i !== sessoes.length - 1) return "";
    return "<text x=\"" + pts[i][0].toFixed(1) + "\" y=\"52\" text-anchor=\"middle\" class=\"spark-rotulo\">S" +
      numeroExibicao(s) + "</text>";
  }).join("");
  return "<svg class=\"spark\" viewBox=\"0 0 " + W + " 56\" aria-label=\"Evolução de carga\">" +
    "<polyline points=\"" + coords + "\" fill=\"none\" stroke-width=\"2\"/>" +
    "<circle cx=\"" + ultimo[0].toFixed(1) + "\" cy=\"" + ultimo[1].toFixed(1) + "\" r=\"3.5\"/>" +
    rotulos + "</svg>";
}


// ---------- Progresso do treino de hoje ----------
let destaqueProximoId = null;
function sessoesDeHojeDoDia(exercicios) {
  const hoje = hojeISO();
  const ids = new Set(exercicios.map((e) => Number(e.id)));
  return state.sessions.filter((s) => s.date === hoje && ids.has(Number(s.exerciseId)));
}
function exerciciosPendentesHoje(exercicios) {
  const resolvidos = new Set(sessoesDeHojeDoDia(exercicios).map((s) => Number(s.exerciseId)));
  return exercicios.filter((e) => !resolvidos.has(Number(e.id)));
}
function proximoPendenteApos(exercicios, exerciseId) {
  const pendentes = exerciciosPendentesHoje(exercicios);
  if (!pendentes.length) return null;
  const i = exercicios.findIndex((e) => Number(e.id) === Number(exerciseId));
  const depois = pendentes.find((e) => exercicios.indexOf(e) > i);
  return depois || pendentes[0];
}
function recordesDoDia(exercicios) {
  const hoje = hojeISO();
  const recordes = [];
  for (const ex of exercicios) {
    const deHoje = sessoesDeHojeDoDia([ex]).filter((s) => s.loadKg != null && s.status !== "skipped");
    if (!deHoje.length) continue;
    const maiorHoje = Math.max(...deHoje.map((s) => s.loadKg));
    const anteriores = sessoesDo(ex.id).filter((s) =>
      s.loadKg != null && s.status !== "skipped" && (!s.date || s.date < hoje) &&
      dataEfetivaSessao(s) < parseData(hoje));
    const maiorAntes = anteriores.length ? Math.max(...anteriores.map((s) => s.loadKg)) : null;
    if (maiorAntes == null || maiorHoje > maiorAntes) {
      recordes.push({ nome: ex.name, kg: maiorHoje, perSide: deHoje.find((s) => s.loadKg === maiorHoje).perSide });
    }
  }
  return recordes;
}
function resumoTextoDoDia(exercicios) {
  const info = diaInfo(diaSelecionado);
  const deHoje = sessoesDeHojeDoDia(exercicios);
  const vol = deHoje.reduce((a, s) => a + volumeSessao(s), 0);
  const linhas = ["Treino de " + info.nome.toLowerCase() + " (" + fmtData(hojeISO()) + ") — " + esc(info.treino)];
  for (const ex of exercicios) {
    const s = deHoje.filter((x) => Number(x.exerciseId) === Number(ex.id)).pop();
    linhas.push(s ? ex.name + ": " + fmtSessao(s) : ex.name + ": —");
  }
  linhas.push("Volume total: " + fmtVolume(vol));
  for (const r of recordesDoDia(exercicios)) {
    linhas.push("Recorde: " + r.nome + " " + fmtKgCurto(r.kg) + "kg" + (r.perSide ? " c" : ""));
  }
  return linhas.join("\n");
}

const ICONE_LAPIS = "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z\"/></svg>";
const ICONE_MAIS = "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 5v14\"/><path d=\"M5 12h14\"/></svg>";
const ICONE_TIMER = "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><line x1=\"10\" x2=\"14\" y1=\"2\" y2=\"2\"/><line x1=\"12\" x2=\"15\" y1=\"14\" y2=\"11\"/><circle cx=\"12\" cy=\"14\" r=\"8\"/></svg>";
const ICONE_CHEVRON = "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"m6 9 6 6 6-6\"/></svg>";
const ICONE_TROFEU = "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M6 9H4.5a2.5 2.5 0 0 1 0-5H6\"/><path d=\"M18 9h1.5a2.5 2.5 0 0 0 0-5H18\"/><path d=\"M4 22h16\"/><path d=\"M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22\"/><path d=\"M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22\"/><path d=\"M18 2H6v7a6 6 0 0 0 12 0V2Z\"/></svg>";

function fmtDataSessaoCurta(sessao) {
  const d = dataEfetivaSessao(sessao);
  if (!d) return "";
  const dias = ["dom", "seg", "ter", "qua", "qui", "sex", "sab"];
  const meses = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  return dias[d.getDay()] + " " + d.getDate() + " de " + meses[d.getMonth()] + ".";
}
function chipDecisao(prog) {
  if (!prog || !prog.decisao) return "";
  if (prog.decisao === "up") return "<span class=\"chip-decisao up\">↑ Subir carga · topo 2/2</span>";
  if (prog.confirmacao === 1) return "<span class=\"chip-decisao conf1\">= Topo 1/2 · confirme</span>";
  if (prog.decisao === "down") return "<span class=\"chip-decisao down\">↓ Reduzir carga · sugestão</span>";
  return "<span class=\"chip-decisao keep\">= Manter carga · sugestão</span>";
}
function cartaoExercicio(ex, proximoId) {
  const listaEx = sessoesDo(ex.id);
  const ultima = listaEx.length ? listaEx[listaEx.length - 1] : null;
  const feita = ultimaRealizada(ex.id);
  const prog = feita ? estadoProgressao(ex, feita) : { decisao: null, confirmacao: 0 };
  const deHoje = sessoesDeHojeDoDia([ex]);
  const statusHoje = deHoje.length
    ? (deHoje[deHoje.length - 1].status === "skipped"
      ? "<span class=\"chip-status pulado\">X pulado</span>"
      : "<span class=\"chip-status feito\">✓ feito</span>")
    : "";
  const ehProximo = proximoId != null && Number(ex.id) === Number(proximoId);
  let cargaHtml;
  if (!ultima) {
    cargaHtml = "<span class=\"carga-grande\">Sem registro</span>";
  } else if (ultima.status === "skipped" || ultima.decision === "X") {
    cargaHtml = "<span class=\"carga-grande\">X <span class=\"carga-reps\">não realizado</span></span>";
  } else {
    cargaHtml = "<span class=\"carga-grande\">" + esc(fmtCarga(ultima)) +
      (ultima.reps && ultima.reps.length ? " <span class=\"carga-reps\">" + ultima.reps.join("/") + "</span>" : "") + "</span>";
  }
  const metaPartes = [
    ex.targetSets + "x" + ex.repMin + "-" + ex.repMax + " · descanso " + esc(ex.restLabel),
    ultima
      ? rotuloSessao(ultima) + " · " + fmtDataSessaoCurta(ultima) + " · Semana " + semanaSessao(ultima)
      : "nenhuma sessão ainda"
  ].filter(Boolean);
  const histAberto = historicoAberto.has(ex.id);
  let html = "<article class=\"card" + (ehProximo ? " proximo" : "") + "\" data-exercicio-id=\"" + ex.id + "\">" +
    "<div class=\"ex-cabecalho\">" +
      "<h3 class=\"ex-nome\">" + esc(ex.name) + statusHoje + "</h3>" +
      "<button type=\"button\" class=\"btn-lapis\" data-ex-editar=\"" + ex.id + "\" aria-label=\"Editar " + esc(ex.name) + "\">" + ICONE_LAPIS + "</button>" +
    "</div>" +
    "<div class=\"carga-linha-grande\">" + cargaHtml + chipDecisao(prog) + "</div>" +
    "<p class=\"ex-meta-linha\">" + metaPartes.join(" · ") + "</p>" +
    "<div class=\"acoes-linha ex-acoes\">" +
      "<button type=\"button\" class=\"btn btn-primario btn-registrar\" data-registrar=\"" + ex.id + "\">" + ICONE_MAIS + "Registrar S" + proximoNumero(ex.id) + "</button>" +
      "<button type=\"button\" class=\"btn btn-timer-ex\" data-timer=\"" + ex.id + "\" aria-label=\"Cronômetro de descanso de " + esc(ex.restLabel) + "\">" + ICONE_TIMER + esc(ex.restLabel) + "</button>" +
      "<button type=\"button\" class=\"btn-texto" + (histAberto ? " aberta" : "") + "\" data-historico=\"" + ex.id + "\" aria-expanded=\"" + (histAberto ? "true" : "false") + "\">Histórico (" + listaEx.length + ")" + ICONE_CHEVRON + "</button>" +
    "</div>";
  if (histAberto) {
    const lista = listaEx.slice().reverse();
    html += "<div class=\"historico\"><h4>Histórico</h4>" + sparkline(ex);
    if (!lista.length) html += "<p class=\"vazio\">Nenhuma sessão ainda.</p>";
    for (const s of lista) {
      html += "<div class=\"hist-item\"><div><strong>" + rotuloSessao(s) + "</strong> · <span class=\"hist-carga\">" + esc(fmtSessao(s)) + "</span>" +
        (s.date ? " <span class=\"muted\">" + fmtData(s.date) + "</span>" : "") +
        (s.note ? "<span class=\"obs\">" + esc(s.note) + "</span>" : "") +
        (s.rawText ? "<span class=\"obs\">Original: " + esc(s.rawText) + "</span>" : "") +
        "</div><button type=\"button\" class=\"btn-lapis\" data-editar=\"" + s.exerciseId + ":" + s.id + "\" aria-label=\"Editar sessão " + rotuloSessao(s) + "\">" + ICONE_LAPIS + "</button></div>";
    }
    html += "</div>";
  }
  html += "</article>";
  return html;
}
function listaExerciciosHtml(exercicios, proximoId) {
  let grupoAtual = null;
  let html = "";
  for (const ex of exercicios) {
    if (ex.groupName !== grupoAtual) {
      grupoAtual = ex.groupName;
      html += "<h3 class=\"grupo-titulo\">" + esc(grupoAtual) + "</h3>";
    }
    html += cartaoExercicio(ex, proximoId);
  }
  return html;
}
function exerciciosDoDia(key) {
  return state.exercises
    .filter((e) => e.dayKey === key)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function renderExercicios() {
  const wrap = $("#lista-exercicios");
  let html = "";
  let exerciciosResumo = null;
  if (ehDescanso(diaSelecionado)) {
    const prox = diaInfo(proximoTreinoApos(diaSelecionado));
    const exerciciosProx = exerciciosDoDia(prox.key);
    exerciciosResumo = exerciciosProx;
    html += "<div class=\"card descanso-card\">" +
      "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\"/></svg>" +
      "<h3>Dia de descanso</h3>" +
      "<p>Recuperação também é treino. Próximo: <strong>" + prox.nome + " · " + esc(prox.treino) + "</strong>.</p>" +
      "<button type=\"button\" class=\"btn btn-primario btn-grande\" data-ver-proximo=\"" + prox.key + "\">Ver treino de " + prox.nome.toLowerCase() + "</button>" +
      "<p class=\"descanso-treinar\">Quer treinar hoje mesmo assim? Toque em Adicionar exercício no final ou em Editar dia.</p>" +
      "<button type=\"button\" class=\"btn btn-grande btn-add-ex\" data-ex-adicionar>+ Adicionar exercício</button></div>" +
      "<h3 class=\"grupo-titulo\">Próximo treino — " + prox.nome.toLowerCase() + "</h3>" +
      listaExerciciosHtml(exerciciosProx, null) +
      "<button type=\"button\" class=\"btn btn-grande btn-add-ex\" data-ex-adicionar>+ Adicionar exercício em " + prox.nome.toLowerCase() + "</button>";
  } else {
    const exercicios = exerciciosDoDia(diaSelecionado);
    exerciciosResumo = exercicios;
    let proximoId = null;
    if (diaSelecionado === diaHojeKey() && exercicios.length) {
      const deHoje = sessoesDeHojeDoDia(exercicios);
      const feitos = new Set(deHoje.filter((s) => s.status !== "skipped").map((s) => Number(s.exerciseId))).size;
      const resolvidos = new Set(deHoje.map((s) => Number(s.exerciseId))).size;
      const pendentes = exerciciosPendentesHoje(exercicios);
      const proximo = pendentes.find((e) => Number(e.id) === Number(destaqueProximoId)) || pendentes[0] || null;
      proximoId = proximo ? Number(proximo.id) : null;
      const pct = Math.round((resolvidos / exercicios.length) * 100);
      html += "<div class=\"progresso-dia\"><div class=\"progresso-dia-topo\">" +
        "<strong>Treino de hoje · " + resolvidos + "/" + exercicios.length + " feitos</strong>" +
        (proximo
          ? "<button type=\"button\" class=\"link-proximo\" data-ir-proximo=\"" + proximo.id + "\" aria-label=\"Ir para o próximo exercício pendente: " + esc(proximo.name) + "\">Próximo: " + esc(proximo.name) + " ↓</button>"
          : "") +
        "</div><div class=\"progresso-barra\"><div style=\"width:" + pct + "%\"></div></div></div>";
      if (resolvidos >= exercicios.length) {
        const vol = deHoje.reduce((a, s) => a + volumeSessao(s), 0);
        const series = deHoje.reduce((a, s) => a + (s.reps ? s.reps.length : 0), 0);
        const recs = recordesDoDia(exercicios);
        html += "<div class=\"card resumo-hoje\">" +
          "<span class=\"resumo-titulo\">" + ICONE_TROFEU + "<strong>Treino concluído!</strong></span>" +
          "<span>" + feitos + "/" + exercicios.length + " exercícios · " + series + " séries · volume " + fmtVolume(vol) + "</span>" +
          (recs.length ? "<span>Recordes do dia: " + recs.map((r) => esc(r.nome) + " " + fmtKgCurto(r.kg) + "kg" + (r.perSide ? " c" : "")).join(" · ") + "</span>" : "") +
          "<button type=\"button\" class=\"btn btn-mini\" data-copiar-resumo>Copiar resumo</button></div>";
      }
    }
    if (!exercicios.length) {
      html += "<div class=\"card\"><p class=\"vazio\">Nenhum exercício neste dia ainda. Use o botão <strong>Adicionar exercício</strong> no final para montar o treino.</p></div>";
    }
    html += listaExerciciosHtml(exercicios, proximoId);
    html += "<button type=\"button\" class=\"btn btn-grande btn-add-ex\" data-ex-adicionar>+ Adicionar exercício em " + diaInfo(diaSelecionado).nome.toLowerCase() + "</button>";
  }
  wrap.innerHTML = html;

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
  wrap.querySelectorAll("[data-ex-editar]").forEach((b) =>
    b.addEventListener("click", () => abrirExercicio(Number(b.dataset.exEditar))));
  const linkProximo = wrap.querySelector("[data-ir-proximo]");
  if (linkProximo) linkProximo.addEventListener("click", () => {
    destaqueProximoId = Number(linkProximo.dataset.irProximo);
    renderExercicios();
    const el = wrap.querySelector("[data-exercicio-id=\"" + destaqueProximoId + "\"]");
    if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ behavior: "smooth", block: "center" });
  });
  const btnVerProximo = wrap.querySelector("[data-ver-proximo]");
  if (btnVerProximo) btnVerProximo.addEventListener("click", () => {
    diaSelecionado = btnVerProximo.dataset.verProximo;
    render();
  });
  const btnCopiarResumo = wrap.querySelector("[data-copiar-resumo]");
  if (btnCopiarResumo) btnCopiarResumo.addEventListener("click", async () => {
    const texto = resumoTextoDoDia(exerciciosResumo);
    try {
      await navigator.clipboard.writeText(texto);
      mostrarToast("Resumo copiado ✓");
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = texto; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); mostrarToast("Resumo copiado ✓"); }
      catch (err) { mostrarToast("Não consegui copiar neste aparelho."); }
      ta.remove();
    }
  });
  wrap.querySelectorAll("[data-ex-adicionar]").forEach((b) =>
    b.addEventListener("click", () => abrirExercicio(null)));
}

function moverExercicio(exerciseId, delta) {
  const ex = exercicioPorId(exerciseId);
  if (!ex) return;
  const doDia = state.exercises.filter((e) => e.dayKey === ex.dayKey)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const i = doDia.findIndex((e) => e.id === exerciseId);
  const j = i + delta;
  if (j < 0 || j >= doDia.length) return;
  const outro = doDia[j];
  const tmp = ex.sortOrder; ex.sortOrder = outro.sortOrder; outro.sortOrder = tmp;
  saveState();
  renderExercicios();
}

function graficoBarrasSemanas() {
  // Volume por semana do programa (S1 a partir de state.programStart), últimas 12.
  const atual = semanaAtualPrograma();
  const de = Math.max(1, atual - 11);
  const semanas = [];
  for (let n = de; n <= atual; n++) {
    const vol = sessoesDaSemanaPrograma(n).reduce((a, s) => a + volumeSessao(s), 0);
    semanas.push({ n, vol });
  }
  const max = Math.max(...semanas.map((s) => s.vol), 1);
  const W = 340, H = 180, X0 = 44, X1 = W - 8, Y0 = 14, Y1 = H - 24;
  const y = (v) => Y1 - (v / max) * (Y1 - Y0);
  const fmtEixoVol = (v) => v >= 1000 ? fmtKgCurto(v / 1000) + " t" : fmtVolume(v);
  let grade = "";
  for (let i = 0; i <= 3; i++) {
    const v = (max / 3) * i;
    grade += "<line x1=\"" + X0 + "\" y1=\"" + y(v).toFixed(1) + "\" x2=\"" + X1 + "\" y2=\"" + y(v).toFixed(1) + "\" class=\"grafico-grade\"/>" +
      "<text x=\"" + (X0 - 5) + "\" y=\"" + (y(v) + 3).toFixed(1) + "\" text-anchor=\"end\" class=\"grafico-eixo\">" + fmtEixoVol(v) + "</text>";
  }
  const largura = (X1 - X0) / semanas.length;
  const barras = semanas.map((s, i) => {
    const h = Math.max(2, Y1 - y(s.vol));
    const x = X0 + i * largura + largura * 0.17;
    return "<rect x=\"" + x.toFixed(1) + "\" y=\"" + y(s.vol).toFixed(1) + "\" width=\"" + (largura * 0.66).toFixed(1) +
      "\" height=\"" + h.toFixed(1) + "\" rx=\"3\" class=\"barra-vol" + (s.n === atual ? " barra-atual" : "") + "\"/>" +
      (s.vol > 0 ? "<text x=\"" + (x + largura * 0.33).toFixed(1) + "\" y=\"" + (y(s.vol) - 4).toFixed(1) + "\" text-anchor=\"middle\" class=\"grafico-valor\">" + fmtVolume(s.vol) + "</text>" : "") +
      "<text x=\"" + (x + largura * 0.33).toFixed(1) + "\" y=\"" + (H - 8) + "\" text-anchor=\"middle\" class=\"grafico-rotulo\">S" + s.n + "</text>";
  }).join("");
  return "<svg class=\"grafico\" viewBox=\"0 0 " + W + " " + H + "\" aria-label=\"Volume por semana do programa\">" + grade + barras + "</svg>" +
    "<p class=\"muted grafico-nota\">Volume = carga × reps (por lado ×2), por semana do programa" +
    (de > 1 ? " (últimas 12 semanas)" : "") + ". Sessões antigas sem data entram na semana do seu número S.</p>";
}

function gradeEixos(W, H, X0, X1, Y0, Y1, vMin, vMax, fmt) {
  let html = "";
  for (let i = 0; i <= 3; i++) {
    const v = vMin + ((vMax - vMin) / 3) * i;
    const yy = Y1 - ((v - vMin) / ((vMax - vMin) || 1)) * (Y1 - Y0);
    html += "<line x1=\"" + X0 + "\" y1=\"" + yy.toFixed(1) + "\" x2=\"" + X1 + "\" y2=\"" + yy.toFixed(1) + "\" class=\"grafico-grade\"/>" +
      "<text x=\"" + (X0 - 5) + "\" y=\"" + (yy + 3).toFixed(1) + "\" text-anchor=\"end\" class=\"grafico-eixo\">" + fmt(v) + "</text>";
  }
  return html;
}

function graficoPeso(periodoDias) {
  let lista = pesosOrdenados();
  if (periodoDias) {
    const corte = parseData(hojeISO()); corte.setDate(corte.getDate() - (periodoDias - 1));
    lista = lista.filter((w) => parseData(w.date) >= corte);
  }
  if (lista.length < 2) return "<p class=\"vazio\">Registre o peso em dias diferentes para ver o gráfico" + (periodoDias ? " neste período" : "") + ".</p>";
  const tempos = lista.map((w) => parseData(w.date).getTime());
  const tMin = Math.min(...tempos), tMax = Math.max(...tempos), tFaixa = (tMax - tMin) || 1;
  const valores = lista.flatMap((w) => [w.kg, mediaMovel7(w)]);
  let vMin = Math.min(...valores), vMax = Math.max(...valores);
  const folga = ((vMax - vMin) || 1) * 0.12;
  vMin -= folga; vMax += folga;
  const W = 340, H = 180, X0 = 38, X1 = W - 8, Y0 = 14, Y1 = H - 24;
  const px = (w) => X0 + ((parseData(w.date).getTime() - tMin) / tFaixa) * (X1 - X0);
  const py = (v) => Y1 - ((v - vMin) / (vMax - vMin)) * (Y1 - Y0);
  const pt = (w, v) => px(w).toFixed(1) + "," + py(v).toFixed(1);
  const linha = lista.map((w) => pt(w, w.kg)).join(" ");
  const media = lista.map((w) => pt(w, mediaMovel7(w))).join(" ");
  const ultimo = lista[lista.length - 1];
  const primeiro = lista[0];
  const rotuloData = (w, ancora) => "<text x=\"" + px(w).toFixed(1) + "\" y=\"" + (H - 8) + "\" text-anchor=\"" + ancora + "\" class=\"grafico-rotulo\">" +
    fmtDataSessaoCurta({ date: w.date }) + "</text>";
  return "<svg class=\"grafico\" viewBox=\"0 0 " + W + " " + H + "\" aria-label=\"Evolução do peso corporal\">" +
    gradeEixos(W, H, X0, X1, Y0, Y1, vMin, vMax, (v) => fmtKgCurto(v)) +
    "<polyline points=\"" + linha + "\" fill=\"none\" class=\"linha-peso\"/>" +
    "<polyline points=\"" + media + "\" fill=\"none\" class=\"linha-media\"/>" +
    "<circle cx=\"" + px(ultimo).toFixed(1) + "\" cy=\"" + py(ultimo.kg).toFixed(1) + "\" r=\"3.5\" class=\"ponto-peso\"/>" +
    "<text x=\"" + px(ultimo).toFixed(1) + "\" y=\"" + (py(ultimo.kg) - 8).toFixed(1) + "\" text-anchor=\"end\" class=\"grafico-valor\">" + fmtKg(ultimo.kg) + "</text>" +
    rotuloData(primeiro, "start") + rotuloData(ultimo, "end") + "</svg>" +
    "<p class=\"muted grafico-nota\">Linha cheia: peso · tracejada: média de 7 dias. De " + fmtKg(Math.min(...valores)) + " a " + fmtKg(Math.max(...valores)) + ".</p>";
}

function recordeDo(exerciseId) {
  let melhor = null;
  for (const s of sessoesDo(exerciseId)) {
    if (s.loadKg == null || s.status === "skipped" || !s.reps || !s.reps.length) continue;
    const repsTotal = s.reps.reduce((a, r) => a + r, 0);
    if (!melhor || s.loadKg > melhor.loadKg ||
        (s.loadKg === melhor.loadKg && repsTotal > melhor.repsTotal)) {
      melhor = { loadKg: s.loadKg, repsTotal, sessao: s };
    }
  }
  return melhor;
}

function renderProgresso() {
  const wrap = $("#progresso-conteudo");
  const hoje = parseData(hojeISO());
  const feitas = sessoesFeitas();
  const diasComTreino = (dias) => {
    const ini = new Date(hoje); ini.setDate(ini.getDate() - (dias - 1));
    return new Set(feitas
      .filter((s) => dataEfetivaSessao(s) >= ini)
      .map((s) => dataEfetivaSessao(s).toDateString())).size;
  };
  const ini7 = new Date(hoje); ini7.setDate(ini7.getDate() - 6);
  const vol7 = volumeEntre(ini7, hoje);
  // Semanas do programa: S1 começa em state.programStart (02/11/2026).
  const semanaAtual = semanaAtualPrograma();
  const faixaAtual = faixaSemanaPrograma(semanaAtual);
  const sessoesSemanaAtual = sessoesDaSemanaPrograma(semanaAtual);
  const volSemanaAtual = sessoesSemanaAtual.reduce((a, s) => a + volumeSessao(s), 0);
  // Sequência de semanas do programa com treino (atual ou anterior)
  const semanasComTreino = new Set(feitas.map((s) => semanaSessao(s)).filter((n) => n > 0));
  let sequencia = 0;
  let cursorN = semanaAtual;
  if (!semanasComTreino.has(cursorN)) cursorN--;
  while (cursorN >= 1 && semanasComTreino.has(cursorN)) { sequencia++; cursorN--; }
  // Totais gerais: sessões sem data contam aqui, mas fora das semanas.
  const todasFeitas = feitas;
  const semData = todasFeitas.filter((s) => !s.date).length;
  const antesPrograma = feitas.filter((s) => s.date && semanaProgramaDe(parseData(s.date)) === 0).length;
  const volumeTotal = todasFeitas.reduce((a, s) => a + volumeSessao(s), 0);
  const repsTotal = todasFeitas.reduce((a, s) => a + s.reps.reduce((x, r) => x + (Number(r) || 0), 0), 0);

  const prontosUp = exerciciosCanonicos().filter((ex) => {
    const f = ultimaRealizada(ex.id);
    return f && estadoProgressao(ex, f).decisao === "up";
  }).length;
  $("#stats-contexto").textContent = "Semana " + semanaAtual + " do programa · Semana 1 começou em " + fmtData(state.programStart);
  $("#stats-sub").textContent = fmtDataCurta(faixaAtual.ini) + " a " + fmtDataCurta(faixaAtual.fim) +
    " · " + todasFeitas.length + " sessões registradas";
  let html =
    "<div class=\"stats-grid\">" +
    "<div class=\"card stat\"><strong>" + diasComTreino(7) + "</strong><span>treinos · 7 dias</span></div>" +
    "<div class=\"card stat\"><strong>" + fmtVolume(volSemanaAtual) + "</strong><span>volume S" + semanaAtual + "</span></div>" +
    "<div class=\"card stat\"><strong>" + sequencia + (sequencia === 1 ? " semana" : " semanas") + "</strong><span>sequência</span></div>" +
    "<div class=\"card stat\"><strong>" + prontosUp + "</strong><span>prontos ↑</span></div>" +
    "</div>" +
    "<div class=\"card\"><h4 class=\"cartao-titulo\">Total geral</h4><p class=\"ultima\"><strong>" + todasFeitas.length + " sessões</strong> · " +
    "<strong>" + fmtVolume(volumeTotal) + "</strong> · <strong>" + repsTotal.toLocaleString("pt-BR") + " reps</strong></p>" +
    (semData ? "<p class=\"sugestao\">" + semData + " sessões antigas sem data são posicionadas nas semanas pelo número S de cada dia (S1 na Semana 1, S2 na Semana 2…).</p>" : "") +
    (antesPrograma ? "<p class=\"sugestao\">" + antesPrograma + " sessões com data anterior ao início do programa também ficam fora das semanas.</p>" : "") +
    "</div>" +
    "<h3 class=\"grupo-titulo\">Volume por semana do programa</h3>" +
    "<div class=\"card\">" + graficoBarrasSemanas() +
    "<p class=\"ultima\">Últimos 7 dias: <strong>" + fmtVolume(vol7) + "</strong></p></div>";

  // Lista semana a semana do programa (mais recente primeiro)
  html += "<h3 class=\"grupo-titulo\">Semanas do programa</h3><div class=\"card\">";
  for (let n = semanaAtual; n >= 1; n--) {
    const faixa = faixaSemanaPrograma(n);
    const lista = sessoesDaSemanaPrograma(n);
    const treinos = new Set(lista.map((s) => dataEfetivaSessao(s).toDateString())).size;
    const vol = lista.reduce((a, s) => a + volumeSessao(s), 0);
    html += "<div class=\"hist-item\"><div><strong>S" + n + "</strong> <span class=\"muted\">" +
      fmtDataCurta(faixa.ini) + "–" + fmtDataCurta(faixa.fim) + "</span>" +
      "<span class=\"obs\">" + treinos + (treinos === 1 ? " treino" : " treinos") + " · " +
      lista.length + (lista.length === 1 ? " sessão" : " sessões") + " · volume " + fmtVolume(vol) + "</span></div>" +
      (n === semanaAtual ? "<span class=\"selo up\">atual</span>" : "") + "</div>";
  }
  html += "</div>";

  // Volume por grupo na semana atual do programa
  const volPorGrupo = new Map();
  for (const s of sessoesSemanaAtual) {
    const exG = exercicioPorId(s.exerciseId);
    if (!exG) continue;
    volPorGrupo.set(exG.groupName, (volPorGrupo.get(exG.groupName) || 0) + volumeSessao(s));
  }
  const gruposVol = Array.from(volPorGrupo.entries()).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  html += "<h3 class=\"grupo-titulo\">Volume por grupo · S" + semanaAtual + "</h3>";
  if (!gruposVol.length) {
    html += "<div class=\"card\"><p class=\"vazio\">Nenhum volume registrado nesta semana ainda.</p></div>";
  } else {
    const maxVol = gruposVol[0][1];
    html += "<div class=\"card\">" + gruposVol.map(([g, v]) =>
      "<div class=\"grupo-vol\"><div class=\"grupo-vol-topo\"><strong>" + esc(g) + "</strong><span>" + fmtVolume(v) + "</span></div>" +
      "<div class=\"meta-barra\"><div style=\"width:" + Math.round(v / maxVol * 100) + "%\"></div></div></div>").join("") + "</div>";
  }

  // Recordes pessoais (exercícios repetidos contam uma vez, histórico unificado)
  const canonicos = exerciciosCanonicos();
  const recordes = canonicos
    .map((ex) => ({ ex, rec: recordeDo(ex.id) }))
    .filter((r) => r.rec)
    .sort((a, b) => b.rec.loadKg - a.rec.loadKg)
    .slice(0, 8);
  html += "<h3 class=\"grupo-titulo\">Recordes</h3>";
  if (!recordes.length) html += "<div class=\"card\"><p class=\"vazio\">Sem cargas registradas ainda.</p></div>";
  for (const { ex, rec } of recordes) {
    html += "<article class=\"card progresso-item\" data-ir=\"" + ex.dayKey + "\">" +
      "<div class=\"ex-cabecalho\"><div><h3 class=\"ex-nome\">" + esc(ex.name) + "</h3>" +
      "<div class=\"ex-meta\">" + diasVinculadosTxt(ex) + " · " + rotuloSessao(rec.sessao) +
      (rec.sessao.date ? " · " + fmtData(rec.sessao.date) : "") + "</div></div>" +
      "<span class=\"selo up\">" + fmtKg(rec.loadKg) + (rec.sessao.perSide ? " c" : "") + "</span></div></article>";
  }

  // Evolução de carga dos mais treinados
  const evolucao = canonicos
    .map((ex) => ({ ex, pontos: sessoesDo(ex.id).filter((s) => s.loadKg != null && s.status !== "skipped") }))
    .filter((r) => r.pontos.length >= 3)
    .sort((a, b) => b.pontos.length - a.pontos.length)
    .slice(0, 5);
  html += "<h3 class=\"grupo-titulo\">Evolução de carga</h3>";
  if (!evolucao.length) html += "<div class=\"card\"><p class=\"vazio\">Registre 3+ sessões com carga de um exercício para ver a evolução.</p></div>";
  for (const { ex, pontos } of evolucao) {
    const atual = pontos[pontos.length - 1].loadKg;
    const rec = recordeDo(ex.id);
    html += "<article class=\"card progresso-item\" data-ir=\"" + ex.dayKey + "\">" +
      "<div class=\"ex-cabecalho\"><div><h3 class=\"ex-nome\">" + esc(ex.name) + "</h3>" +
      "<div class=\"ex-meta\">atual " + fmtKg(atual) + " · recorde " + fmtKg(rec.loadKg) + " · " + pontos.length + " sessões</div></div></div>" +
      sparkline(ex) + "</article>";
  }

  // Busca: carga por exercício, com 1RM estimado (Epley) e evolução
  html += "<h3 class=\"grupo-titulo\">Carga por exercício</h3>" +
    "<div class=\"card\"><label>Buscar exercício" +
    "<input id=\"busca-exercicio\" type=\"search\" placeholder=\"Ex.: supino\" autocomplete=\"off\" value=\"" + esc(buscaExercicioTxt) + "\"></label>" +
    "<div id=\"busca-resultados\"></div><div id=\"busca-detalhe\"></div></div>";

  // Parados há muito tempo
  const parados = [];
  for (const ex of canonicos) {
    const realizadas = sessoesDo(ex.id).filter((s) => s.status !== "skipped" && s.reps && s.reps.length);
    if (!realizadas.length) continue;
    const ultima = realizadas[realizadas.length - 1];
    const dias = diasEntre(dataEfetivaSessao(ultima), hoje);
    if (dias >= 21) parados.push({ ex, dias });
  }
  parados.sort((a, b) => b.dias - a.dias);
  if (parados.length) {
    html += "<h3 class=\"grupo-titulo\">Sem registro há um tempo</h3>";
    for (const { ex, dias } of parados.slice(0, 6)) {
      html += "<article class=\"card progresso-item\" data-ir=\"" + ex.dayKey + "\">" +
        "<div class=\"ex-cabecalho\"><div><h3 class=\"ex-nome\">" + esc(ex.name) + "</h3>" +
        "<div class=\"ex-meta\">" + diasVinculadosTxt(ex) + " · última há " + dias + " dias</div></div>" +
        "<span class=\"selo down\">" + dias + "d</span></div></article>";
    }
  }

  const grupos = { up: [], confirmar: [], keep: [], down: [], sem: [] };
  for (const ex of canonicos.slice().sort((a, b) => a.sortOrder - b.sortOrder)) {
    const feita = ultimaRealizada(ex.id);
    const prog = feita ? estadoProgressao(ex, feita) : { decisao: null, confirmacao: 0 };
    const chave = prog.decisao === "up" ? "up"
      : prog.confirmacao === 1 ? "confirmar"
      : (prog.decisao || "sem");
    grupos[chave].push({ ex, feita, prog });
  }
  function secao(titulo, itens, vazio) {
    let html = "<h3 class=\"grupo-titulo\">" + titulo + " (" + itens.length + ")</h3>";
    if (!itens.length) return html + "<div class=\"card\"><p class=\"vazio\">" + vazio + "</p></div>";
    for (const { ex, feita, prog } of itens) {
      const confTxt = prog && prog.confirmacao ? " · " + txtConfirmacao(prog.confirmacao) : "";
      html += "<article class=\"card progresso-item\" data-ir=\"" + ex.dayKey + "\">" +
        "<div class=\"ex-cabecalho\"><div><h3 class=\"ex-nome\">" + esc(ex.name) + "</h3>" +
        "<div class=\"ex-meta\">" + diasVinculadosTxt(ex) + " · " + esc(ex.groupName) + " · " +
        ex.targetSets + "x" + ex.repMin + "-" + ex.repMax + confTxt + "</div></div></div>" +
        "<p class=\"ultima\">" + (feita ? rotuloSessao(feita) + ": <strong>" + esc(fmtSessao(feita)) + "</strong>" : "Sem sessão realizada") + "</p></article>";
    }
    return html;
  }
  html +=
    secao("↑ Prontos para subir (topo 2/2)", grupos.up, "Nenhum exercício com o topo confirmado em duas sessões seguidas.") +
    secao("Topo 1/2 — confirmar na próxima", grupos.confirmar, "Nenhum exercício aguardando confirmação do topo.") +
    secao("↓ Reduzir carga", grupos.down, "Nenhum exercício abaixo do mínimo da faixa.") +
    secao("= Manter carga", grupos.keep, "Nenhum exercício dentro da faixa.") +
    secao("Sem registro", grupos.sem, "Todos os exercícios já têm registro.");
  wrap.innerHTML = html;
  wrap.querySelectorAll("[data-ir]").forEach((el) =>
    el.addEventListener("click", () => { diaSelecionado = el.dataset.ir; trocarView("treino"); render(); }));
  const buscaInput = wrap.querySelector("#busca-exercicio");
  if (buscaInput) buscaInput.addEventListener("input", () => {
    buscaExercicioTxt = buscaInput.value;
    renderBuscaStats();
  });
  renderBuscaStats();

}


// ---------- 1RM estimado (Epley) e busca de carga por exercício ----------
let buscaExercicioTxt = "";
let exercicioStatsId = null;
function umRM(sessao) {
  if (!sessao || sessao.loadKg == null || !sessao.reps || !sessao.reps.length) return null;
  const reps = Math.max(...sessao.reps.map((r) => Number(r) || 0));
  if (!reps) return null;
  return sessao.loadKg * (1 + reps / 30);
}
function melhor1RM(exerciseId) {
  let melhor = null;
  for (const s of sessoesDo(exerciseId)) {
    if (s.status === "skipped") continue;
    const v = umRM(s);
    if (v != null && (melhor == null || v > melhor)) melhor = v;
  }
  return melhor;
}
function graficoEvolucaoExercicio(ex) {
  const pontos = sessoesDo(ex.id)
    .filter((s) => s.loadKg != null && s.status !== "skipped" && s.reps && s.reps.length);
  if (pontos.length < 2) return "<p class=\"vazio\">Registre 2+ sessões com carga para ver a evolução.</p>";
  const cargas = pontos.map((s) => s.loadKg);
  const rms = pontos.map((s) => umRM(s));
  let vMin = Math.min(...cargas), vMax = Math.max(...rms);
  const folga = ((vMax - vMin) || 1) * 0.12;
  vMin -= folga; vMax += folga;
  const W = 340, H = 180, X0 = 38, X1 = W - 8, Y0 = 14, Y1 = H - 24;
  const px = (i) => X0 + (i / (pontos.length - 1)) * (X1 - X0);
  const py = (v) => Y1 - ((v - vMin) / (vMax - vMin)) * (Y1 - Y0);
  const pt = (i, v) => px(i).toFixed(1) + "," + py(v).toFixed(1);
  const linhaCarga = pontos.map((s, i) => pt(i, s.loadKg)).join(" ");
  const linhaRM = pontos.map((s, i) => pt(i, umRM(s))).join(" ");
  const ult = pontos[pontos.length - 1];
  const passo = pontos.length <= 7 ? 1 : Math.ceil(pontos.length / 7);
  const rotulos = pontos.map((s, i) => {
    if (i % passo !== 0 && i !== pontos.length - 1) return "";
    return "<text x=\"" + px(i).toFixed(1) + "\" y=\"" + (H - 8) + "\" text-anchor=\"middle\" class=\"grafico-rotulo\">S" +
      numeroExibicao(s) + "</text>";
  }).join("");
  return "<svg class=\"grafico\" viewBox=\"0 0 " + W + " " + H + "\" aria-label=\"Evolução de carga de " + esc(ex.name) + "\">" +
    gradeEixos(W, H, X0, X1, Y0, Y1, vMin, vMax, (v) => fmtKgCurto(v)) +
    "<polyline points=\"" + linhaCarga + "\" fill=\"none\" class=\"linha-peso\"/>" +
    "<polyline points=\"" + linhaRM + "\" fill=\"none\" class=\"linha-media\"/>" +
    "<circle cx=\"" + px(pontos.length - 1).toFixed(1) + "\" cy=\"" + py(ult.loadKg).toFixed(1) + "\" r=\"3.5\" class=\"ponto-peso\"/>" +
    "<text x=\"" + px(pontos.length - 1).toFixed(1) + "\" y=\"" + (py(ult.loadKg) - 8).toFixed(1) + "\" text-anchor=\"end\" class=\"grafico-valor\">" + fmtKg(ult.loadKg) + "</text>" +
    rotulos + "</svg>" +
    "<p class=\"muted grafico-nota\">Linha cheia: carga · tracejada: 1RM estimado (Epley). De " + fmtKg(Math.min(...cargas)) + " a " + fmtKg(Math.max(...rms)) + ".</p>";
}
function renderBuscaStats() {
  const resEl = $("#busca-resultados");
  const detEl = $("#busca-detalhe");
  if (!resEl || !detEl) return;
  const termo = chaveNome(buscaExercicioTxt || "");
  const canonicos = exerciciosCanonicos()
    .filter((ex) => !termo || chaveNome(ex.name).includes(termo))
    .sort((a2, b2) => a2.name.localeCompare(b2.name, "pt-BR"));
  if (!canonicos.length) {
    resEl.innerHTML = "<p class=\"vazio\">Nenhum exercício com esse nome.</p>";
    detEl.innerHTML = "";
    return;
  }
  if (exercicioStatsId == null || !canonicos.some((ex) => Number(ex.id) === Number(exercicioStatsId))) {
    exercicioStatsId = canonicos[0].id;
  }
  resEl.innerHTML = canonicos.slice(0, 8).map((ex) => {
    const rec = recordeDo(ex.id);
    const rm = melhor1RM(ex.id);
    return "<button type=\"button\" class=\"busca-item" + (Number(ex.id) === Number(exercicioStatsId) ? " ativa" : "") +
      "\" data-busca-ex=\"" + ex.id + "\"><span>" + esc(ex.name) + "</span>" +
      "<small>" + (rec ? "recorde " + fmtKg(rec.loadKg) + (rec.sessao.perSide ? " c" : "") : "sem carga") +
      (rm != null ? " · 1RM ≈ " + fmtKg(rm) : "") + "</small></button>";
  }).join("");
  resEl.querySelectorAll("[data-busca-ex]").forEach((b) =>
    b.addEventListener("click", () => { exercicioStatsId = Number(b.dataset.buscaEx); renderBuscaStats(); }));
  const ex = exercicioPorId(exercicioStatsId);
  const feita = ultimaRealizada(ex.id);
  const rmAtual = feita ? umRM(feita) : null;
  const rmMelhor = melhor1RM(ex.id);
  detEl.innerHTML = "<h4 class=\"cartao-titulo\">" + esc(ex.name) + "</h4>" +
    "<p class=\"ultima\">Última: <strong>" + (feita ? esc(fmtSessao(feita)) : "sem registro") + "</strong>" +
    (rmAtual != null ? " · 1RM estimado: <strong>" + fmtKg(rmAtual) + "</strong>" : "") +
    (rmMelhor != null ? " · melhor 1RM: <strong>" + fmtKg(rmMelhor) + "</strong>" : "") + "</p>" +
    graficoEvolucaoExercicio(ex);
}

// ---------- Aba Peso ----------
let periodoPeso = 90;
function sequenciaPesos() {
  const datas = new Set(pesosOrdenados().map((w) => w.date));
  const cursor = parseData(hojeISO());
  const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  if (!datas.has(iso(cursor))) cursor.setDate(cursor.getDate() - 1);
  let n = 0;
  while (datas.has(iso(cursor))) { n++; cursor.setDate(cursor.getDate() - 1); }
  return n;
}
function renderPeso() {
  const wrap = $("#peso-conteudo");
  if (!wrap) return;
  const ultimo = ultimoPeso();
  const v7 = variacaoPeso(7), v30 = variacaoPeso(30);
  const streak = sequenciaPesos();
  $("#peso-contexto").textContent = ultimo
    ? "Último registro: " + fmtKg(ultimo.kg) + " · média 7 dias " + fmtKg(mediaMovel7(ultimo))
    : "Pesagem diária";
  $("#peso-sub").textContent = ultimo
    ? "Sequência de " + streak + (streak === 1 ? " dia" : " dias") + " se pesando · média de 7 dias " + fmtKg(mediaMovel7(ultimo))
    : "Registre a pesagem de hoje para começar a média de 7 dias";
  // 1) Registrar peso (topo, uso diário)
  let html = "<div class=\"card\">" +
    "<h4 class=\"cartao-titulo\">Pesagem de hoje</h4>" +
    (ultimo && ultimo.date === hojeISO()
      ? "<p class=\"ultima\">Hoje: <strong>" + fmtKg(ultimo.kg) + "</strong></p>"
      : "<p class=\"vazio\">Nenhuma pesagem hoje ainda.</p>") +
    "<div class=\"acoes-linha\"><button type=\"button\" class=\"btn btn-primario\" id=\"btn-peso-aba\">Registrar peso</button></div></div>";
  if (ultimo) {
    // 2) Indicadores
    html += "<div class=\"stats-grid\">" +
      "<div class=\"card stat\"><strong>" + fmtKg(ultimo.kg) + "</strong><span>atual</span></div>" +
      "<div class=\"card stat\"><strong>" + fmtKg(mediaMovel7(ultimo)) + "</strong><span>média 7 dias</span></div>" +
      "<div class=\"card stat\"><strong>" + (v7 != null ? fmtVariacao(v7) : "—") + "</strong><span>variação 7 dias</span></div>" +
      "<div class=\"card stat\"><strong>" + streak + (streak === 1 ? " dia" : " dias") + "</strong><span>sequência</span></div>" +
      "</div>" +
      (v30 != null ? "<p class=\"sugestao\">Variação em 30 dias: <strong>" + fmtVariacao(v30) + "</strong></p>" : "");
    // 3) Tendência
    html += "<h3 class=\"grupo-titulo\">Tendência</h3><div class=\"card\">" +
      "<div class=\"cfg-segmentos periodo-peso\" role=\"group\" aria-label=\"Período do gráfico\">" +
      [30, 90, 365].map((p) => "<button type=\"button\" class=\"cfg-seg" + (periodoPeso === p ? " ativa" : "") +
        "\" data-periodo-peso=\"" + p + "\">" + p + " dias</button>").join("") + "</div>" +
      graficoPeso(periodoPeso) + "</div>";
  }
  // 4) Meta
  html += "<h3 class=\"grupo-titulo\">Meta</h3><div class=\"card\">";
  if (ultimo && state.weightGoalKg) {
    const primeiro = pesosOrdenados()[0].kg;
    const total = primeiro - state.weightGoalKg;
    const feito = primeiro - ultimo.kg;
    const pct = total !== 0 ? Math.max(0, Math.min(100, Math.round(feito / total * 100))) : 0;
    const falta = Math.abs(ultimo.kg - state.weightGoalKg);
    html += "<p class=\"sugestao\">Meta: <strong>" + fmtKg(state.weightGoalKg) + "</strong> · " +
      (falta < 0.05 ? "meta atingida ✓" : "faltam " + fmtKg(falta)) + " (" + pct + "%)</p>" +
      "<div class=\"meta-barra\"><div style=\"width:" + pct + "%\"></div></div>";
  }
  html += "<label>Meta de peso (kg, opcional)<span class=\"meta-linha\">" +
    "<input id=\"meta-peso\" type=\"number\" inputmode=\"decimal\" step=\"0.1\" min=\"20\" max=\"400\" placeholder=\"Ex.: 80\" value=\"" +
    (state.weightGoalKg || "") + "\">" +
    "<button type=\"button\" class=\"btn btn-mini\" id=\"btn-meta-peso\">Salvar meta</button></span></label>" +
    "</div>";
  // 5) Histórico
  const pesos = pesosOrdenados().slice().reverse();
  if (pesos.length) {
    html += "<h3 class=\"grupo-titulo\">Histórico de pesagens</h3><div class=\"card\">";
    for (const w of pesos.slice(0, 30)) {
      html += "<div class=\"hist-item\"><div><strong>" + fmtKg(w.kg) + "</strong> <span class=\"muted\">" + fmtData(w.date) + "</span>" +
        (w.note ? "<span class=\"obs\">" + esc(w.note) + "</span>" : "") +
        "</div><button type=\"button\" class=\"btn-lapis\" data-peso-editar=\"" + w.id + "\" aria-label=\"Editar peso de " + fmtData(w.date) + "\">" + ICONE_LAPIS + "</button></div>";
    }
    html += "</div>";
  }
  wrap.innerHTML = html;
  const btnPeso = wrap.querySelector("#btn-peso-aba");
  if (btnPeso) btnPeso.addEventListener("click", () => abrirPeso(null));
  wrap.querySelectorAll("[data-periodo-peso]").forEach((b) =>
    b.addEventListener("click", () => { periodoPeso = Number(b.dataset.periodoPeso); renderPeso(); }));
  wrap.querySelectorAll("[data-peso-editar]").forEach((b) =>
    b.addEventListener("click", () => abrirPeso(Number(b.dataset.pesoEditar))));
  const btnMeta = wrap.querySelector("#btn-meta-peso");
  if (btnMeta) btnMeta.addEventListener("click", () => {
    const v = Number(String(wrap.querySelector("#meta-peso").value).replace(",", "."));
    state.weightGoalKg = v > 0 ? v : null;
    saveState();
    renderPeso();
  });
}

function renderConfiguracoes() {
  const cfg = state.settings;
  document.querySelectorAll("[data-setting]").forEach((b) => {
    const ligada = !!cfg[b.dataset.setting];
    b.classList.toggle("ativa", ligada);
    b.setAttribute("aria-checked", ligada ? "true" : "false");
    b.setAttribute("aria-label", b.dataset.rotulo + ": " + (ligada ? "ligado" : "desligado"));
  });
  document.querySelectorAll("[data-incremento]").forEach((b) => {
    const ativa = b.dataset.incremento === cfg.incrementMode;
    b.classList.toggle("ativa", ativa);
    b.setAttribute("aria-pressed", ativa ? "true" : "false");
  });
  document.querySelectorAll(".cfg-incremento-linha").forEach((linhaInc) =>
    linhaInc.classList.toggle("cfg-desativado", !cfg.autoIncrease));
}
document.querySelectorAll("[data-setting]").forEach((b) =>
  b.addEventListener("click", () => {
    const chave = b.dataset.setting;
    state.settings[chave] = !state.settings[chave];
    if (saveState()) {
      renderConfiguracoes();
      mostrarToast(b.dataset.rotulo + ": " + (state.settings[chave] ? "ligado" : "desligado"));
    } else {
      state.settings[chave] = !state.settings[chave];
      mostrarToast("Não consegui salvar neste aparelho.");
    }
  }));
document.querySelectorAll("[data-incremento]").forEach((b) =>
  b.addEventListener("click", () => {
    state.settings.incrementMode = b.dataset.incremento;
    if (saveState()) renderConfiguracoes();
    else mostrarToast("Não consegui salvar neste aparelho.");
  }));

function renderDados() {
  renderConfiguracoes();
  const inpPrograma = $("#programa-inicio");
  if (inpPrograma && inpPrograma.value !== state.programStart) inpPrograma.value = state.programStart;
  $("#dados-resumo").innerHTML =
    "<strong>" + state.exercises.length + " exercícios</strong> · <strong>" +
    state.sessions.length + " sessões</strong> · <strong>" + state.weights.length +
    " registros de peso</strong> salvos neste aparelho.";
}

// ---------- Formulário de sessão ----------
function exercicioPorId(id) { return state.exercises.find((e) => Number(e.id) === Number(id)); }

let ultimaBaseForm = null; // última sessão realizada (referência do formulário)
function montarReps(quantidade, valores, referencias) {
  const wrap = $("#f-reps");
  wrap.innerHTML = "";
  for (let i = 0; i < quantidade; i++) {
    const linha = document.createElement("div");
    linha.className = "rep-linha";
    const rotulo = document.createElement("span");
    rotulo.className = "rep-rotulo";
    rotulo.textContent = "Série " + (i + 1);
    const input = document.createElement("input");
    input.type = "number"; input.inputMode = "numeric"; input.min = "0"; input.max = "99";
    input.className = "rep-input";
    input.setAttribute("pattern", "[0-9]*");
    input.setAttribute("enterkeyhint", i < quantidade - 1 ? "next" : "done");
    input.setAttribute("aria-label", "Repetições da série " + (i + 1));
    input.placeholder = "reps";
    if (valores && valores[i] != null) input.value = valores[i];
    input.addEventListener("input", atualizarSugestaoForm);
    input.addEventListener("focus", () => { try { input.select(); } catch (e) {} });
    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      const inputs = Array.from(wrap.querySelectorAll("input.rep-input"));
      const prox = inputs[inputs.indexOf(input) + 1];
      if (prox) { prox.focus(); try { prox.select(); } catch (err) {} }
      else input.blur();
    });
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
    const ref = document.createElement("span");
    ref.className = "rep-ref";
    ref.textContent = referencias && referencias[i] != null ? "última: " + referencias[i] : "";
    linha.append(rotulo, menos, input, mais, ref);
    wrap.appendChild(linha);
  }
}
function referenciasForm() {
  return ultimaBaseForm && ultimaBaseForm.reps ? ultimaBaseForm.reps : null;
}
// Incremento sugerido: só dispara com o topo CONFIRMADO (2/2) e com o
// aumento automático ligado nas Configurações. Modo "auto": +1kg em carga
// por lado pequena ou carga leve (isolador); +2,5kg nos demais.
function incrementoSugerido(ex, base) {
  if (!base || base.loadKg == null) return 0;
  if (!state.settings.autoIncrease) return 0;
  if (confirmacaoAtual(ex) !== 2) return 0;
  const modo = state.settings.incrementMode;
  if (modo === "1") return 1;
  if (modo === "2.5") return 2.5;
  if ((base.perSide && base.loadKg <= 20) || base.loadKg <= 15) return 1;
  return 2.5;
}
function fmtKgCurto(v) {
  return String(Math.round(v * 10) / 10).replace(".", ",");
}
function repsDoForm() {
  return Array.from($("#f-reps").querySelectorAll("input.rep-input"))
    .map((i) => (i.value === "" ? null : Number(i.value)));
}
function candidataDoForm() {
  const cargaRaw = $("#f-carga").value.replace(",", ".");
  return {
    id: editando && editando.sessionId ? editando.sessionId : null,
    reps: repsDoForm().filter((r) => r != null),
    loadKg: pcSelecionado || cargaRaw === "" ? null : Number(cargaRaw),
    perSide: porLadoSelecionado,
    bodyweight: pcSelecionado,
    status: "done"
  };
}
function atualizarSugestaoForm() {
  if (!editando) return;
  const ex = exercicioPorId(editando.exerciseId);
  const candidata = candidataDoForm();
  const prog = candidata.reps.length ? estadoProgressao(ex, candidata) : { decisao: null, confirmacao: 0 };
  const sug = prog.decisao;
  $("#f-sugestao").textContent = sug
    ? "Pela sua regra (" + ex.repMin + "-" + ex.repMax + "): " + DECISAO_TXT[sug] +
      (sug === "up" ? " — topo confirmado 2/2; só com técnica e amplitude mantidas."
        : prog.confirmacao === 1 ? " — topo 1/2: confirme na próxima sessão para subir." : ".")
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
  const sessao = sessionId ? state.sessions.find((s) => Number(s.id) === Number(sessionId)) : null;
  editando = { exerciseId: sessao ? sessao.exerciseId : exerciseId, sessionId };
  const numero = sessao ? numeroExibicao(sessao) : proximoNumero(exerciseId);
  $("#sheet-titulo").textContent = (sessao ? "Editar" : "Registrar") + " " + diaInfo(ex.dayKey).curto + " S" + numero;
  $("#form-exercicio-nome").textContent = ex.name + " · " + ex.targetSets + "x" + ex.repMin + "-" + ex.repMax +
    " · descanso " + ex.restLabel;
  // Nova sessão: pré-preenche com a última sessão realizada (carga, c/PC e reps),
  // para ele só ajustar o que mudou. Editando: usa os valores da própria sessão.
  const base = sessao || ultimaRealizada(exerciseId);
  ultimaBaseForm = ultimaRealizada(exerciseId);
  const inc = sessao ? 0 : incrementoSugerido(ex, ultimaBaseForm);
  $("#f-carga").value = base && base.loadKg != null ? Math.round((base.loadKg + inc) * 10) / 10 : "";
  $("#f-incremento-hint").textContent = inc
    ? "Sugestão: +" + fmtKgCurto(inc) + "kg (topo confirmado 2/2) — ajuste se quiser."
    : (!sessao && ultimaBaseForm && confirmacaoAtual(ex) === 1
      ? "Topo 1/2 — repita o topo nesta sessão para subir na próxima."
      : "");
  $("#f-igual-ultima").hidden = !ultimaBaseForm;
  $("#f-repetir-salvar").hidden = !ultimaBaseForm || !!sessao;
  $("#f-numero").value = numero;
  porLadoSelecionado = base ? !!base.perSide : ex.perSide;
  pcSelecionado = base ? !!base.bodyweight : false;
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
  const qtd = base && base.reps && base.reps.length ? base.reps.length : ex.targetSets;
  const valoresIniciais = inc
    ? Array.from({ length: qtd }, () => ex.repMin)
    : (base ? base.reps : null);
  montarReps(qtd, valoresIniciais, referenciasForm());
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
function aplicarIgualUltima() {
  const base = ultimaBaseForm;
  if (!base) return;
  $("#f-carga").value = base.loadKg != null ? base.loadKg : "";
  porLadoSelecionado = !!base.perSide;
  pcSelecionado = !!base.bodyweight;
  pintarToggles();
  naoRealizadoSelecionado = false;
  pintarRealizado();
  decisaoSelecionada = "";
  pintarDecisao();
  $("#f-incremento-hint").textContent = "";
  const qtd = base.reps && base.reps.length ? base.reps.length : 3;
  montarReps(qtd, base.reps, referenciasForm());
  atualizarSugestaoForm();
  mostrarToast("Preenchido igual à última sessão — é só salvar.");
}
$("#f-igual-ultima").addEventListener("click", aplicarIgualUltima);
$("#f-repetir-salvar").addEventListener("click", () => {
  if (!ultimaBaseForm || !editando || editando.sessionId) return;
  aplicarIgualUltima();
  salvarSessao();
});
$("#f-add-serie").addEventListener("click", () => {
  const valores = repsDoForm();
  if (valores.length < 8) montarReps(valores.length + 1, valores, referenciasForm());
  atualizarSugestaoForm();
});
$("#f-rem-serie").addEventListener("click", () => {
  const valores = repsDoForm();
  if (valores.length > 1) montarReps(valores.length - 1, valores, referenciasForm());
  atualizarSugestaoForm();
});

$("#form-sessao").addEventListener("submit", (e) => {
  e.preventDefault();
  salvarSessao();
});
function salvarSessao() {
  if (!editando) return;
  const ex = exercicioPorId(editando.exerciseId);
  const decisaoSel = decisaoSelecionada;
  const pc = pcSelecionado;
  const naoRealizado = naoRealizadoSelecionado;
  const reps = naoRealizado ? [] : repsDoForm().filter((r) => r != null);
  const cargaRaw = $("#f-carga").value.replace(",", ".");
  const carga = pc || naoRealizado || cargaRaw === "" ? null : Number(cargaRaw);
  let decisao = naoRealizado ? "X" : (decisaoSel || null);
  if (!decisao && reps.length) {
    decisao = estadoProgressao(ex, {
      id: editando.sessionId || null, reps, loadKg: carga,
      perSide: porLadoSelecionado, bodyweight: pc, status: "done"
    }).decisao;
  }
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

  const numeroDigitado = Number($("#f-numero").value);
  const numeroSessao = numeroDigitado >= 1 && numeroDigitado <= 999 ? Math.round(numeroDigitado) : null;
  if (editando.sessionId) {
    const s = state.sessions.find((x) => Number(x.id) === Number(editando.sessionId));
    if (s) Object.assign(s, dados, numeroSessao ? { sessionNumber: numeroSessao } : {});
  } else {
    const novoId = state.sessions.length ? Math.max(...state.sessions.map((s) => Number(s.id) || 0)) + 1 : 1;
    state.sessions.push(Object.assign(
      { id: novoId, sessionNumber: numeroSessao || proximoNumero(ex.id), rawText: null }, dados));
  }
  if (!saveState()) { mostrarToast("Não consegui salvar neste aparelho."); return; }
  const eraNovo = !editando.sessionId;
  fecharForm();
  // Facilidade: cronômetro de descanso começa ao salvar; tela rola até o
  // próximo exercício pendente do dia e o destaca.
  if (eraNovo && !naoRealizado && state.settings.autoRest) iniciarTimer(ex.id);
  const doDia = state.exercises.filter((e) => e.dayKey === ex.dayKey)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const proximo = diaSelecionado === diaHojeKey() ? proximoPendenteApos(doDia, ex.id) : null;
  destaqueProximoId = proximo ? Number(proximo.id) : null;
  render();
  if (proximo && state.settings.autoScrollNext) {
    const el = document.querySelector("[data-exercicio-id=\"" + proximo.id + "\"]");
    if (el && typeof el.scrollIntoView === "function") {
      setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
    }
  }
}

$("#f-apagar").addEventListener("click", () => {
  if (!editando || !editando.sessionId) return;
  if (!confirm("Apagar esta sessão? Isso não tem desfazer.")) return;
  state.sessions = state.sessions.filter((s) => Number(s.id) !== Number(editando.sessionId));
  saveState();
  fecharForm();
  render();
});

// ---------- Exercícios: adicionar / editar / remover ----------
let editandoExercicio = null; // id ou null (novo)
let exPorLado = false;
function rotuloDescanso(seg) {
  if (seg === 150) return "2-3min";
  if (seg % 60 === 0 && seg >= 120) return (seg / 60) + "min";
  return seg + "s";
}
function pintarExPorLado() {
  const b = $("#ex-porlado");
  b.classList.toggle("ativa", exPorLado);
  b.setAttribute("aria-pressed", exPorLado ? "true" : "false");
}
$("#ex-porlado").addEventListener("click", () => { exPorLado = !exPorLado; pintarExPorLado(); });

function pintarChipsDescanso() {
  const atual = Number($("#ex-descanso").value);
  document.querySelectorAll("[data-descanso-chip]").forEach((b) => {
    const ativa = Number(b.dataset.descansoChip) === atual;
    b.classList.toggle("ativa", ativa);
    b.setAttribute("aria-pressed", ativa ? "true" : "false");
  });
}
document.querySelectorAll("[data-descanso-chip]").forEach((b) =>
  b.addEventListener("click", () => {
    const seg = Number(b.dataset.descansoChip);
    $("#ex-descanso").value = seg;
    $("#ex-descanso-rotulo").value = rotuloDescanso(seg);
    pintarChipsDescanso();
  }));
$("#ex-descanso").addEventListener("input", () => {
  const seg = Number($("#ex-descanso").value);
  if (seg >= 10 && seg <= 600) $("#ex-descanso-rotulo").value = rotuloDescanso(seg);
  pintarChipsDescanso();
});
function atualizarAvisoOutroDia() {
  const el = $("#ex-aviso-outro-dia");
  const nome = $("#ex-nome").value.trim();
  const diaSel = $("#ex-dia").value;
  const chave = chaveNome(nome);
  const outros = nome
    ? state.exercises.filter((e) => chaveNome(e.name) === chave &&
        Number(e.id) !== Number(editandoExercicio) && e.dayKey !== diaSel)
    : [];
  if (!outros.length) { el.hidden = true; el.textContent = ""; return; }
  const dias = outros.map((e) => diaInfo(e.dayKey).nome).join(" e ");
  el.textContent = "Este exercício também aparece em " + dias +
    " — histórico compartilhado entre os dias. A faixa de repetições continua sendo a de cada dia.";
  el.hidden = false;
}
$("#ex-nome").addEventListener("input", atualizarAvisoOutroDia);
$("#ex-dia").addEventListener("change", atualizarAvisoOutroDia);

function abrirExercicio(exerciseId) {
  editandoExercicio = exerciseId;
  const ex = exerciseId ? exercicioPorId(exerciseId) : null;
  $("#ex-sheet-titulo").textContent = ex ? "Editar exercício" : "Novo exercício";
  const selDia = $("#ex-dia");
  selDia.innerHTML = DIAS.filter((d) => !ehDescanso(d.key))
    .map((d) => "<option value=\"" + d.key + "\">" + d.nome + " · " + esc(d.treino) + "</option>").join("");
  selDia.value = ex ? ex.dayKey : (ehDescanso(diaSelecionado) ? proximoTreinoApos(diaSelecionado) : diaSelecionado);
  $("#ex-nome").value = ex ? ex.name : "";
  $("#ex-grupo").value = ex ? ex.groupName : "";
  $("#ex-series").value = ex ? ex.targetSets : 3;
  $("#ex-repmin").value = ex ? ex.repMin : 8;
  $("#ex-repmax").value = ex ? ex.repMax : 12;
  $("#ex-descanso").value = ex ? ex.restSeconds : 90;
  $("#ex-descanso-rotulo").value = ex ? ex.restLabel : rotuloDescanso(90);
  pintarChipsDescanso();
  const grupos = Array.from(new Set(state.exercises.map((e) => e.groupName).filter(Boolean)))
    .sort((a, b) => a.localeCompare(b, "pt-BR"));
  $("#grupos-sugestoes").innerHTML = grupos.map((g) => "<option value=\"" + esc(g) + "\"></option>").join("");
  exPorLado = ex ? !!ex.perSide : false;
  pintarExPorLado();
  $("#ex-msg").textContent = "";
  $("#ex-apagar").hidden = !ex;
  $("#ex-apagar").textContent = ex ? "Remover exercício de " + diaInfo(ex.dayKey).nome.toLowerCase() : "Remover exercício";
  $("#ex-duplicar").hidden = !ex;
  $("#ex-mover-linha").hidden = !ex;
  atualizarAvisoOutroDia();
  pintarPosicaoExercicio();
  $("#ex-sheet-backdrop").hidden = false;
  document.body.style.overflow = "hidden";
}
function pintarPosicaoExercicio() {
  const el = $("#ex-posicao");
  if (!el || !editandoExercicio) return;
  const ex = exercicioPorId(editandoExercicio);
  if (!ex) return;
  const doDia = state.exercises.filter((e) => e.dayKey === ex.dayKey)
    .sort((a2, b2) => a2.sortOrder - b2.sortOrder);
  const i = doDia.findIndex((e) => Number(e.id) === Number(ex.id));
  el.textContent = (i + 1) + " de " + doDia.length + " em " + diaInfo(ex.dayKey).nome;
}
$("#ex-mover-cima").addEventListener("click", () => {
  if (!editandoExercicio) return;
  moverExercicio(editandoExercicio, -1);
  pintarPosicaoExercicio();
});
$("#ex-mover-baixo").addEventListener("click", () => {
  if (!editandoExercicio) return;
  moverExercicio(editandoExercicio, 1);
  pintarPosicaoExercicio();
});
function fecharExercicio() {
  $("#ex-sheet-backdrop").hidden = true;
  document.body.style.overflow = "";
  editandoExercicio = null;
}
$("#ex-sheet-fechar").addEventListener("click", fecharExercicio);
$("#ex-cancelar").addEventListener("click", fecharExercicio);
$("#ex-sheet-backdrop").addEventListener("click", (e) => {
  if (e.target === e.currentTarget) fecharExercicio();
});
$("#form-exercicio").addEventListener("submit", (e) => {
  e.preventDefault();
  const nome = $("#ex-nome").value.trim();
  const series = Number($("#ex-series").value);
  let repMin = Number($("#ex-repmin").value);
  let repMax = Number($("#ex-repmax").value);
  const descanso = Number($("#ex-descanso").value);
  // Faixa digitada invertida (ex.: 12–10): corrige a ordem em vez de recusar.
  if (repMin >= 1 && repMax >= 1 && repMin > repMax) { const t = repMin; repMin = repMax; repMax = t; }
  const erro = !$("#ex-dia").value ? "Todos os dias estão marcados como descanso. Desmarque um dia em Editar dia."
    : !nome ? "Dê um nome ao exercício."
    : !(series >= 1 && series <= 10) ? "Séries: use um número de 1 a 10."
    : !(repMin >= 1 && repMax >= repMin) ? "Confira a faixa de repetições."
    : !(descanso >= 10 && descanso <= 600) ? "Descanso: use de 10 a 600 segundos."
    : "";
  if (erro) {
    const msg = $("#ex-msg");
    msg.textContent = erro;
    msg.classList.add("msg-erro");
    msg.scrollIntoView({ block: "center" });
    return;
  }
  $("#ex-msg").classList.remove("msg-erro");
  // Parâmetros compartilhados: valem para o exercício em TODOS os dias em que
  // ele aparece (mesmo nome = mesmo exercício). A faixa de repetições é de
  // cada dia (não unificar): editar a faixa de sexta não muda a de segunda.
  const parametros = {
    name: nome, targetSets: series,
    restSeconds: descanso,
    restLabel: $("#ex-descanso-rotulo").value.trim() || rotuloDescanso(descanso),
    perSide: exPorLado
  };
  const faixaDoDia = { repMin, repMax };
  let alvo;
  if (editandoExercicio) {
    alvo = exercicioPorId(editandoExercicio);
    if (!alvo) { $("#ex-msg").textContent = "Exercício não encontrado. Feche e tente de novo."; return; }
    const vinculados = exerciciosVinculados(alvo);
    for (const v of vinculados) Object.assign(v, parametros);
    Object.assign(alvo, faixaDoDia);
    alvo.dayKey = $("#ex-dia").value;
    alvo.groupName = $("#ex-grupo").value.trim() || "Geral";
    diaSelecionado = alvo.dayKey;
  } else {
    const novoId = state.exercises.length ? Math.max(...state.exercises.map((x) => Number(x.id) || 0)) + 1 : 1;
    const ordem = state.exercises.length ? Math.max(...state.exercises.map((x) => Number(x.sortOrder) || 0)) + 1 : 0;
    alvo = Object.assign({ id: novoId, sortOrder: ordem, dayKey: $("#ex-dia").value, groupName: $("#ex-grupo").value.trim() || "Geral" }, parametros, faixaDoDia);
    state.exercises.push(alvo);
    // Se já existe o mesmo exercício em outro dia, os parâmetros valem para todos.
    for (const v of exerciciosVinculados(alvo)) Object.assign(v, parametros);
    diaSelecionado = alvo.dayKey;
  }
  if (!saveState()) {
    $("#ex-msg").textContent = "Não consegui salvar neste aparelho. Tente de novo.";
    return;
  }
  fecharExercicio();
  render();
  mostrarToast("Exercício salvo ✓");
});
$("#ex-apagar").addEventListener("click", () => {
  if (!editandoExercicio) return;
  const ex = exercicioPorId(editandoExercicio);
  if (!ex) return;
  const vinculados = exerciciosVinculados(ex);
  const n = state.sessions.filter((s) => Number(s.exerciseId) === Number(ex.id)).length;
  const outrosDias = vinculados.filter((v) => Number(v.id) !== Number(ex.id));
  const ok = confirm("Remover \"" + ex.name + "\" de " + diaInfo(ex.dayKey).nome + "?\n\n" +
    (n ? "As " + n + " sessões registradas neste dia também serão apagadas. " : "") +
    (outrosDias.length ? "O mesmo exercício continua em " + outrosDias.map((v) => diaInfo(v.dayKey).nome).join(" e ") + ", com o histórico de lá. " : "") +
    "Isso não tem desfazer.");
  if (!ok) return;
  state.sessions = state.sessions.filter((s) => Number(s.exerciseId) !== Number(ex.id));
  state.exercises = state.exercises.filter((x) => Number(x.id) !== Number(ex.id));
  historicoAberto.delete(ex.id);
  saveState();
  fecharExercicio();
  render();
});

$("#ex-duplicar").addEventListener("click", () => {
  if (!editandoExercicio) return;
  const ex = exercicioPorId(editandoExercicio);
  if (!ex) return;
  const novoId = state.exercises.length ? Math.max(...state.exercises.map((x) => Number(x.id) || 0)) + 1 : 1;
  // Entra logo depois do original, empurrando os seguintes do mesmo dia.
  state.exercises
    .filter((e) => e.dayKey === ex.dayKey && e.sortOrder > ex.sortOrder)
    .forEach((e) => { e.sortOrder += 1; });
  state.exercises.push({
    id: novoId, dayKey: ex.dayKey, groupName: ex.groupName,
    name: ex.name + " (cópia)", targetSets: ex.targetSets,
    repMin: ex.repMin, repMax: ex.repMax,
    restSeconds: ex.restSeconds, restLabel: ex.restLabel,
    perSide: ex.perSide, sortOrder: ex.sortOrder + 1
  });
  if (!saveState()) { $("#ex-msg").textContent = "Não consegui salvar neste aparelho. Tente de novo."; return; }
  fecharExercicio();
  render();
  mostrarToast("Exercício duplicado ✓");
});

// ---------- Peso corporal ----------
let editandoPeso = null; // id ou null (novo)
function abrirPeso(pesoId) {
  editandoPeso = pesoId;
  const w = pesoId ? state.weights.find((x) => x.id === pesoId) : null;
  $("#peso-sheet-titulo").textContent = w ? "Editar peso" : "Registrar peso";
  const ultimo = ultimoPeso();
  $("#p-kg").value = w ? w.kg : (ultimo ? ultimo.kg : "");
  $("#p-data").value = w ? w.date : hojeISO();
  $("#p-obs").value = w && w.note ? w.note : "";
  $("#p-msg").textContent = "";
  $("#p-apagar").hidden = !w;
  $("#peso-sheet-backdrop").hidden = false;
  document.body.style.overflow = "hidden";
}
function fecharPeso() {
  $("#peso-sheet-backdrop").hidden = true;
  document.body.style.overflow = "";
  editandoPeso = null;
}
$("#peso-sheet-fechar").addEventListener("click", fecharPeso);
$("#peso-cancelar").addEventListener("click", fecharPeso);
$("#peso-sheet-backdrop").addEventListener("click", (e) => {
  if (e.target === e.currentTarget) fecharPeso();
});
$("#form-peso").addEventListener("submit", (e) => {
  e.preventDefault();
  const kg = Number(String($("#p-kg").value).replace(",", "."));
  const data = $("#p-data").value || hojeISO();
  if (!(kg >= 20 && kg <= 400)) { $("#p-msg").textContent = "Informe um peso válido em kg."; return; }
  const dados = { date: data, kg: Math.round(kg * 10) / 10, note: $("#p-obs").value.trim() || null };
  if (editandoPeso) {
    Object.assign(state.weights.find((x) => x.id === editandoPeso), dados);
  } else {
    // Um registro por dia: registrar de novo no mesmo dia atualiza o valor.
    const mesmoDia = state.weights.find((x) => x.date === data);
    if (mesmoDia) Object.assign(mesmoDia, dados);
    else {
      const novoId = state.weights.length ? Math.max(...state.weights.map((x) => x.id || 0)) + 1 : 1;
      state.weights.push(Object.assign({ id: novoId }, dados));
    }
  }
  saveState();
  fecharPeso();
  render();
});
document.querySelectorAll("[data-peso-delta]").forEach((b) =>
  b.addEventListener("click", () => {
    const campo = $("#p-kg");
    const atual = Number(String(campo.value).replace(",", ".")) || (ultimoPeso() ? ultimoPeso().kg : 0);
    campo.value = Math.max(0, Math.round((atual + Number(b.dataset.pesoDelta)) * 10) / 10);
  }));
$("#p-apagar").addEventListener("click", () => {
  if (!editandoPeso) return;
  if (!confirm("Apagar este registro de peso?")) return;
  state.weights = state.weights.filter((x) => x.id !== editandoPeso);
  saveState();
  fecharPeso();
  render();
});

// ---------- Cronômetro de descanso ----------
const timer = { restante: 0, total: 0, original: 0, intervalo: null, pausado: false, nome: "", sub: "" };
const ICONE_PAUSA = "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"6\" y=\"4\" width=\"4\" height=\"16\" rx=\"1\"/><rect x=\"14\" y=\"4\" width=\"4\" height=\"16\" rx=\"1\"/></svg>";
const ICONE_PLAY = "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><polygon points=\"6 3 20 12 6 21 6 3\"/></svg>";
function fmtTempo(seg) {
  const m = Math.floor(seg / 60), s = seg % 60;
  return m + ":" + String(s).padStart(2, "0");
}
function pintarTimer() {
  $("#timer-nome").textContent = timer.nome;
  $("#timer-sub").textContent = timer.sub;
  $("#timer-tempo").textContent = fmtTempo(Math.max(0, timer.restante));
  $("#timer-progresso").style.width =
    (timer.total ? Math.max(0, (timer.restante / timer.total) * 100) : 0) + "%";
  const btnPausar = $("#timer-pausar");
  btnPausar.innerHTML = timer.pausado ? ICONE_PLAY : ICONE_PAUSA;
  btnPausar.setAttribute("aria-label", timer.pausado ? "Continuar" : "Pausar");
  $("#timer").classList.toggle("fim", timer.restante <= 0);
}
function iniciarTimer(exerciseId) {
  const ex = exercicioPorId(exerciseId);
  timer.nome = "Descanso";
  timer.sub = ex.name;
  timer.original = ex.restSeconds;
  timer.total = timer.restante = ex.restSeconds;
  timer.pausado = false;
  $("#timer").hidden = false;
  pintarTimer();
  iniciarTimerPorSegundos();
}
$("#timer-pausar").addEventListener("click", () => { timer.pausado = !timer.pausado; pintarTimer(); });
$("#timer-reiniciar").addEventListener("click", () => {
  if (!timer.original) return;
  timer.total = timer.restante = timer.original;
  timer.pausado = false;
  if (!timer.intervalo) iniciarTimerPorSegundos();
  pintarTimer();
});
function iniciarTimerPorSegundos() {
  clearInterval(timer.intervalo);
  timer.intervalo = setInterval(() => {
    if (timer.pausado) return;
    timer.restante -= 1;
    pintarTimer();
    if (timer.restante <= 0) {
      clearInterval(timer.intervalo);
      timer.intervalo = null;
      timer.restante = 0;
      pintarTimer();
      if (!state.settings.timerAlerts) return;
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
$("#timer-mais").addEventListener("click", () => {
  const estavaFim = timer.restante <= 0;
  timer.restante += 30; timer.total += 30; timer.pausado = false;
  if (estavaFim) iniciarTimerPorSegundos();
  pintarTimer();
});
$("#timer-fechar").addEventListener("click", () => {
  clearInterval(timer.intervalo);
  timer.intervalo = null;
  $("#timer").hidden = true;
});

// ---------- Backup: exportar / importar / copiar ----------
function montarBackup() {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    exercises: state.exercises,
    sessions: state.sessions,
    weights: state.weights,
    weightGoalKg: state.weightGoalKg,
    programStart: state.programStart,
    settings: state.settings,
    daySettings: state.daySettings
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
  // weights é opcional (backups antigos não têm); se vier, precisa ser lista.
  if (obj.weights != null && !Array.isArray(obj.weights)) throw new Error("Pesos inválidos no backup.");
  return normalizarEstado(obj);
}

$("#btn-programa-inicio").addEventListener("click", () => {
  const v = $("#programa-inicio").value;
  if (!dataValidaISO(v)) { mostrarToast("Data inválida para o início do programa."); return; }
  state.programStart = v;
  if (saveState()) { render(); mostrarToast("Início do programa salvo ✓"); }
  else mostrarToast("Não consegui salvar neste aparelho.");
});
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
      "Importar " + obj.exercises.length + " exercícios, " + obj.sessions.length +
      " sessões e " + obj.weights.length + " registros de peso?\n\nIsso substitui os dados atuais deste aparelho (" +
      state.sessions.length + " sessões).");
    if (!ok) return;
    state = { version: BACKUP_VERSION, exercises: obj.exercises, sessions: obj.sessions, weights: obj.weights, weightGoalKg: obj.weightGoalKg, programStart: obj.programStart, settings: obj.settings, daySettings: obj.daySettings };
    saveState();
    render();
    $("#dados-msg").textContent = "Backup importado: " + obj.sessions.length + " sessões neste aparelho.";
  } catch (err) {
    $("#dados-msg").textContent = "Não consegui importar: " + err.message;
  }
});

// ---------- Importar pesos (colar texto ou arquivo .csv/.txt) ----------
// Aceita linhas "data peso": 02/11/2026 82,4 · 2026-11-02;82.4 · com tab/espaço.
// Um registro por dia: importar substitui o peso já registrado naquele dia.
let pesosImportacao = null; // {registros:[{date,kg}], invalidas, duplicadas}
function analisarPesosTexto(texto) {
  const porData = new Map();
  let invalidas = 0, duplicadas = 0;
  const linhas = String(texto || "").split(/\r?\n/);
  linhas.forEach((linhaBruta, idx) => {
    const linha = linhaBruta.trim();
    if (!linha) return;
    const mData = linha.match(/(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    let iso = null, resto = linha;
    if (mData) {
      if (mData[1]) iso = mData[1] + "-" + mData[2].padStart(2, "0") + "-" + mData[3].padStart(2, "0");
      else iso = mData[6] + "-" + mData[5].padStart(2, "0") + "-" + mData[4].padStart(2, "0");
      resto = linha.replace(mData[0], " ");
    }
    const mPeso = resto.match(/\d+(?:[.,]\d+)?/);
    const kg = mPeso ? Number(mPeso[0].replace(",", ".")) : NaN;
    if (!iso || !dataValidaISO(iso) || !(kg >= 20 && kg <= 400)) {
      // Cabeçalho típico de planilha ("data;peso") não conta como erro.
      if (!(idx === 0 && /data|peso|kg/i.test(linha))) invalidas++;
      return;
    }
    if (porData.has(iso)) duplicadas++;
    porData.set(iso, Math.round(kg * 10) / 10); // repetido no texto: vale o último
  });
  const registros = Array.from(porData.entries())
    .map(([date, kg]) => ({ date, kg }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  return { registros, invalidas, duplicadas };
}
function pintarPreviaPesos() {
  const el = $("#pesos-previa");
  if (!pesosImportacao) { el.innerHTML = ""; return; }
  const { registros, invalidas, duplicadas } = pesosImportacao;
  if (!registros.length) {
    el.innerHTML = "<p class=\"msg msg-erro\">Nenhum registro válido encontrado. Use uma linha por dia: data e peso (ex.: 02/11/2026 82,4).</p>";
    return;
  }
  const existentes = new Set(state.weights.map((w) => w.date));
  const substituem = registros.filter((r) => existentes.has(r.date)).length;
  const periodo = fmtData(registros[0].date) + " a " + fmtData(registros[registros.length - 1].date);
  const amostra = registros.slice(0, 5)
    .map((r) => "<div class=\"hist-item\"><div><strong>" + fmtKg(r.kg) + "</strong> <span class=\"muted\">" + fmtData(r.date) + "</span></div></div>")
    .join("");
  el.innerHTML = "<p class=\"ultima\"><strong>" + registros.length + " registros</strong> · " + periodo + "</p>" +
    "<p class=\"sugestao\">" + (registros.length - substituem) + " novos · " + substituem + " substituem o peso do mesmo dia" +
    (duplicadas ? " · " + duplicadas + " datas repetidas no texto (vale a última)" : "") +
    (invalidas ? " · " + invalidas + " linhas ignoradas" : "") + "</p>" +
    amostra + (registros.length > 5 ? "<p class=\"sugestao\">… e mais " + (registros.length - 5) + ".</p>" : "") +
    "<div class=\"acoes-linha\"><button type=\"button\" class=\"btn btn-primario\" id=\"btn-pesos-confirmar\">Confirmar importação</button>" +
    "<button type=\"button\" class=\"btn\" id=\"btn-pesos-cancelar\">Cancelar</button></div>";
  $("#btn-pesos-confirmar").addEventListener("click", aplicarImportacaoPesos);
  $("#btn-pesos-cancelar").addEventListener("click", () => { pesosImportacao = null; pintarPreviaPesos(); });
}
function aplicarImportacaoPesos() {
  if (!pesosImportacao || !pesosImportacao.registros.length) return;
  let novos = 0, substituidos = 0;
  let proximoId = state.weights.length ? Math.max(...state.weights.map((w) => Number(w.id) || 0)) + 1 : 1;
  for (const r of pesosImportacao.registros) {
    const existente = state.weights.find((w) => w.date === r.date);
    if (existente) { existente.kg = r.kg; substituidos++; }
    else { state.weights.push({ id: proximoId++, date: r.date, kg: r.kg, note: null }); novos++; }
  }
  if (!saveState()) { $("#pesos-msg").textContent = "Não consegui salvar neste aparelho."; return; }
  const total = pesosImportacao.registros.length;
  pesosImportacao = null;
  $("#pesos-texto").value = "";
  render();
  pintarPreviaPesos();
  $("#pesos-msg").textContent = "Pesos importados: " + total + " registros (" + novos + " novos, " + substituidos + " atualizados).";
  mostrarToast("Pesos importados ✓");
}
$("#btn-pesos-previa").addEventListener("click", () => {
  pesosImportacao = analisarPesosTexto($("#pesos-texto").value);
  pintarPreviaPesos();
});
$("#input-pesos-arquivo").addEventListener("change", async (e) => {
  const arquivo = e.target.files[0];
  e.target.value = "";
  if (!arquivo) return;
  try {
    $("#pesos-texto").value = await arquivo.text();
    pesosImportacao = analisarPesosTexto($("#pesos-texto").value);
    pintarPreviaPesos();
  } catch (err) {
    $("#pesos-msg").textContent = "Não consegui ler o arquivo de pesos.";
  }
});

function historicoTexto() {
  const linhas = ["#Treino", ""];
  for (const dia of DIAS) {
    linhas.push(dia.nome.toUpperCase() + " | " + diaInfo(dia.key).treino.toUpperCase(), "");
    if (ehDescanso(dia.key)) continue;
    let grupo = null;
    const exercicios = state.exercises.filter((e) => e.dayKey === dia.key)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    for (const ex of exercicios) {
      if (ex.groupName !== grupo) { grupo = ex.groupName; linhas.push(grupo.toUpperCase()); }
      linhas.push(ex.name + " | " + ex.targetSets + "x" + ex.repMin + "-" + ex.repMax + " | " + ex.restLabel);
      const unificadas = sessoesDo(ex.id);
      // No texto, cada dia lista só as sessões feitas nele, com o S daquele dia.
      for (const s of unificadas.filter((x) => Number(x.exerciseId) === Number(ex.id))) {
        const n = numeroExibicao(s);
        if (s.status === "skipped" || s.decision === "X") { linhas.push("S" + n + ": não"); continue; }
        const reps = s.reps && s.reps.length ? " " + s.reps.join("/") : "";
        const dec = s.decision === "up" ? " - SUBIR"
          : s.decision === "keep" ? " ="
          : s.decision === "down" ? " ↓"
          : s.decision ? " " + s.decision : "";
        linhas.push("S" + n + ": " + fmtCarga(s) + reps + dec +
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
  state = estadoVazio();
  saveState();
  render();
  $("#dados-msg").textContent = "Dados apagados. Estrutura inicial restaurada.";
});


// ---------- Editar dia (foco e descanso) ----------
let diaDescansoSelecionado = false;
function pintarDiaDescanso() {
  const b = $("#dia-descanso");
  b.classList.toggle("ativa", diaDescansoSelecionado);
  b.setAttribute("aria-checked", diaDescansoSelecionado ? "true" : "false");
  b.setAttribute("aria-label", "Dia de descanso: " + (diaDescansoSelecionado ? "ligado" : "desligado"));
}
function abrirDia() {
  const info = diaInfo(diaSelecionado);
  $("#dia-sheet-titulo").textContent = "Editar " + info.nome.toLowerCase();
  $("#dia-foco").value = info.treino;
  diaDescansoSelecionado = !!info.rest;
  pintarDiaDescanso();
  $("#dia-msg").textContent = "";
  $("#dia-sheet-backdrop").hidden = false;
  document.body.style.overflow = "hidden";
}
function fecharDia() {
  $("#dia-sheet-backdrop").hidden = true;
  document.body.style.overflow = "";
}
$("#btn-editar-dia").addEventListener("click", abrirDia);

// ---------- Folha de configurações ----------
function abrirConfiguracoes() {
  renderConfiguracoes();
  $("#cfg-sheet-backdrop").hidden = false;
  document.body.style.overflow = "hidden";
}
function fecharConfiguracoes() {
  $("#cfg-sheet-backdrop").hidden = true;
  document.body.style.overflow = "";
}
$("#btn-configuracoes").addEventListener("click", abrirConfiguracoes);
$("#cfg-sheet-fechar").addEventListener("click", fecharConfiguracoes);
$("#cfg-pronto").addEventListener("click", fecharConfiguracoes);
$("#cfg-sheet-backdrop").addEventListener("click", (e) => {
  if (e.target === e.currentTarget) fecharConfiguracoes();
});
$("#dia-descanso").addEventListener("click", () => {
  diaDescansoSelecionado = !diaDescansoSelecionado;
  pintarDiaDescanso();
});
$("#dia-sheet-fechar").addEventListener("click", fecharDia);
$("#dia-cancelar").addEventListener("click", fecharDia);
$("#dia-sheet-backdrop").addEventListener("click", (e) => {
  if (e.target === e.currentTarget) fecharDia();
});
$("#form-dia").addEventListener("submit", (e) => {
  e.preventDefault();
  const foco = $("#dia-foco").value.trim();
  if (!diaDescansoSelecionado && !foco) {
    $("#dia-msg").textContent = "Dê um nome ao foco do treino (ex.: Push).";
    return;
  }
  state.daySettings[diaSelecionado] = {
    focus: foco || diaConfig(diaSelecionado).focus,
    rest: diaDescansoSelecionado
  };
  if (!saveState()) { $("#dia-msg").textContent = "Não consegui salvar neste aparelho."; return; }
  fecharDia();
  render();
  mostrarToast("Dia salvo ✓");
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
