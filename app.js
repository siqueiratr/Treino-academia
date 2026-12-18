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
  const n = Math.round(v);
  return n.toLocaleString("pt-BR") + (n === 1 ? " série" : " séries");
}
// Volume de uma sessão: somatório de séries realizadas (cada item de reps é
// 1 série). Só sessões realizadas contam: skipped e sessões sem reps ficam
// fora. A carga não entra na conta.
function volumeSessao(s) {
  if (!s || s.status === "skipped" || !s.reps || !s.reps.length) return 0;
  return s.reps.length;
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


// ---------- Home (resumo do dia) ----------
function sequenciaSemanasTreinando() {
  const comTreino = new Set(sessoesRealizadas().map((s) => semanaSessao(s)));
  let w = semanaAtualPrograma();
  if (!comTreino.has(w)) w--;
  let n = 0;
  while (w >= 1 && comTreino.has(w)) { n++; w--; }
  return n;
}
function sparklinePesoHome() {
  const lista = pesosOrdenados().slice(-14);
  if (lista.length < 2) return "";
  const valores = lista.map((w) => w.kg);
  const min = Math.min(...valores), max = Math.max(...valores);
  const faixa = max - min || 1;
  const W = 320, X0 = 6, X1 = W - 6, Y0 = 5, Y1 = 30;
  const pts = lista.map((w, i) => [
    X0 + (i / (lista.length - 1)) * (X1 - X0),
    Y1 - ((w.kg - min) / faixa) * (Y1 - Y0)
  ]);
  const coords = pts.map((pt) => pt[0].toFixed(1) + "," + pt[1].toFixed(1)).join(" ");
  const ultimo = pts[pts.length - 1];
  return "<svg class=\"spark spark-mini home-spark\" viewBox=\"0 0 " + W + " 36\" aria-label=\"Mini-gráfico dos últimos pesos\">" +
    "<polyline points=\"" + coords + "\" fill=\"none\" stroke-width=\"2\"/>" +
    "<circle cx=\"" + ultimo[0].toFixed(1) + "\" cy=\"" + ultimo[1].toFixed(1) + "\" r=\"3\"/></svg>";
}
function renderHome() {
  const el = $("#home-conteudo");
  if (!el) return;
  const hojeKey = diaHojeKey();
  const hojeInfo = diaInfo(hojeKey);
  const dataTxt = parseData(hojeISO()).toLocaleDateString("pt-BR",
    { weekday: "long", day: "numeric", month: "long" });
  $("#home-contexto").textContent = "Hoje · " + dataTxt;
  const semanaAtual = semanaAtualPrograma();
  const seqSemanas = sequenciaSemanasTreinando();
  $("#home-sub").textContent = "Semana " + semanaAtual + " do programa" +
    (seqSemanas ? " · sequência de " + seqSemanas + (seqSemanas === 1 ? " semana" : " semanas") + " treinando" : "");

  const descansoHoje = ehDescanso(hojeKey);
  const alvoKey = descansoHoje ? proximoTreinoKey() : hojeKey;
  const alvoInfo = diaInfo(alvoKey);
  const exsAlvo = exerciciosDoDia(alvoKey);
  let html = "";

  // Topo em duas colunas: treino de hoje (esquerda) e peso rápido (direita).
  html += "<div class=\"home-topo\">";
  if (descansoHoje) {
    html += "<div class=\"card home-treino home-topo-card\">" +
      "<span class=\"home-rotulo\">Hoje é descanso</span>" +
      "<strong class=\"home-treino-titulo\">" + esc(alvoInfo.nome) + "</strong>" +
      "<span class=\"home-treino-foco\">" + esc(alvoInfo.treino) + "</span>" +
      "<span class=\"ex-meta\">" + exsAlvo.length + (exsAlvo.length === 1 ? " exercício" : " exercícios") + "</span>" +
      "<button type=\"button\" class=\"btn btn-primario home-topo-btn\" id=\"home-abrir-treino\" data-home-dia=\"" + alvoKey + "\">Abrir próximo</button></div>";
  } else {
    const deHoje = sessoesDeHojeDoDia(exsAlvo);
    const resolvidos = new Set(deHoje.map((s) => Number(s.exerciseId))).size;
    const pct = exsAlvo.length ? Math.round(resolvidos / exsAlvo.length * 100) : 0;
    const concluido = exsAlvo.length > 0 && resolvidos >= exsAlvo.length;
    const proximoHoje = exerciciosPendentesHoje(exsAlvo)[0] || null;
    html += "<div class=\"card home-treino home-topo-card\">" +
      "<span class=\"home-rotulo\">Treino de hoje</span>" +
      "<strong class=\"home-treino-titulo\">" + esc(hojeInfo.nome) + "</strong>" +
      "<span class=\"home-treino-foco\">" + esc(hojeInfo.treino) + "</span>" +
      "<span class=\"ex-meta home-feitos\">" + resolvidos + "/" + exsAlvo.length + " feitos" + (concluido ? " · concluído ✓" : "") + "</span>" +
      (proximoHoje ? "<span class=\"ex-meta home-proximo\">Próximo: " + esc(proximoHoje.name) + "</span>" : "") +
      "<div class=\"progresso-barra home-barra\"><div style=\"width:" + pct + "%\"></div></div>" +
      "<button type=\"button\" class=\"btn btn-primario home-topo-btn\" id=\"home-abrir-treino\" data-home-dia=\"" + hojeKey + "\">" +
      (concluido ? "Ver treino" : resolvidos ? "Continuar" : "Abrir treino") + "</button></div>";
  }

  // Peso rápido: registra o peso de hoje sem sair da Home.
  const ultimoTopo = ultimoPeso();
  const m7Topo = media7Hoje();
  const pesoHojeTopo = state.weights.find((w) => w.date === hojeISO()) || null;
  const kgTopo = pesoHojeTopo ? pesoHojeTopo.kg : (ultimoTopo ? ultimoTopo.kg : "");
  html += "<div class=\"card home-peso home-topo-card\">" +
    "<span class=\"home-rotulo\">Peso</span>";
  if (ultimoTopo) {
    html += "<strong class=\"home-peso-valor\">" + fmtKg(ultimoTopo.kg) + "</strong>" +
      "<span class=\"ex-meta\">" + (pesoHojeTopo ? "hoje" : "último · " + fmtData(ultimoTopo.date)) +
      (m7Topo != null ? " · média 7d " + fmtKg(m7Topo) : "") + "</span>" +
      sparklinePesoHome();
  } else {
    html += "<span class=\"ex-meta\">Nenhum peso ainda. Registre o de hoje:</span>";
  }
  html += "<form id=\"form-peso-home\" novalidate>" +
    "<div class=\"stepper home-peso-stepper\">" +
    "<button type=\"button\" class=\"step-btn\" data-home-peso-step=\"-0.1\" aria-label=\"Diminuir 0,1kg\">−</button>" +
    "<input id=\"home-peso-kg\" type=\"number\" inputmode=\"decimal\" step=\"0.1\" min=\"20\" max=\"400\" placeholder=\"82,4\" value=\"" + kgTopo + "\" aria-label=\"Peso de hoje em kg\">" +
    "<button type=\"button\" class=\"step-btn\" data-home-peso-step=\"0.1\" aria-label=\"Aumentar 0,1kg\">+</button>" +
    "</div>" +
    "<button type=\"submit\" class=\"btn btn-primario home-topo-btn\">" + (pesoHojeTopo ? "Atualizar peso" : "Registrar peso") + "</button>" +
    "<p id=\"home-peso-msg\" class=\"msg\" role=\"status\"></p></form>" +
    "<button type=\"button\" class=\"btn btn-secundario btn-mini home-peso-detalhes\" id=\"home-ver-peso\">Detalhes</button></div>";
  html += "</div>";

  // Resumo da semana (completo, vindo das Estatísticas): séries, treinos
  // feitos/previstos, sequência, destaque de progresso e decisões da semana.
  const sessoesSemana = sessoesDaSemanaPrograma(semanaAtual);
  const seriesSemana = sessoesSemana.reduce((acc, s) => acc + volumeSessao(s), 0);
  const treinosSemana = new Set(sessoesSemana.map((s) => {
    const d = dataEfetivaSessao(s);
    return d ? d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate() : "";
  })).size;
  const treinosPrevistos = DIAS.filter((d) => !ehDescanso(d.key)).length;
  const canonicosHome = exerciciosCanonicos();
  const destaqueHome = itensProgressoQuantitativo(canonicosHome)
    .filter((i) => i.classe === "progredindo")
    .sort((a, b) => b.dRMpct - a.dRMpct)[0] || null;
  const mapaHome = mapaCanonico();
  const contDecSemana = { up: 0, keep: 0, down: 0, F: 0 };
  for (const s of sessoesRealizadas().filter((x) => semanaSessao(x) === semanaAtual)) {
    const d = decisaoEfetiva(s, mapaHome);
    if (d && contDecSemana[d] != null) contDecSemana[d]++;
  }
  // Check dos dias da semana atual: ✓ dia com sessão realizada, ✗ dia de
  // treino já passado sem registro, neutro hoje/futuro e descanso.
  const faixaSemana = faixaSemanaPrograma(semanaAtual);
  const diasComSessao = new Set(sessoesSemana.map((s) => {
    const d = dataEfetivaSessao(s);
    return d ? DIAS[(d.getDay() + 6) % 7].key : "";
  }));
  const hojeData = parseData(hojeISO());
  const checkDias = DIAS.map((d) => {
    const dataDia = new Date(faixaSemana.ini.getFullYear(), faixaSemana.ini.getMonth(), faixaSemana.ini.getDate());
    dataDia.setDate(dataDia.getDate() + ordemDia(d.key));
    const descanso = ehDescanso(d.key);
    let classe, simbolo, rotulo;
    if (diasComSessao.has(d.key)) { classe = "feito"; simbolo = "✓"; rotulo = "treinou"; }
    else if (descanso) { classe = "descanso"; simbolo = "—"; rotulo = "descanso"; }
    else if (dataDia < hojeData) { classe = "faltou"; simbolo = "✗"; rotulo = "faltou"; }
    else if (dataDia.getTime() === hojeData.getTime()) { classe = "hoje"; simbolo = "•"; rotulo = "hoje, ainda sem registro"; }
    else { classe = "futuro"; simbolo = "•"; rotulo = "ainda não chegou"; }
    return "<span class=\"semana-dia " + classe + "\" data-dia-semana=\"" + d.key + "\" data-status=\"" + classe +
      "\" role=\"img\" aria-label=\"" + esc(d.nome) + ": " + rotulo + "\">" +
      "<span class=\"semana-dia-nome\">" + esc(d.curto.toUpperCase()) + "</span>" +
      "<span class=\"semana-dia-simbolo\" aria-hidden=\"true\">" + simbolo + "</span></span>";
  }).join("");
  html += "<h3 class=\"grupo-titulo\">Resumo da semana</h3><div class=\"card resumo-semana\">" +
    "<div class=\"semana-check\" aria-label=\"Dias da semana: treinos feitos e faltas\">" + checkDias + "</div>" +
    "<div class=\"resumo-semana-numeros\">" +
    "<span><strong>" + seriesSemana + "</strong> séries na S" + semanaAtual + "</span>" +
    "<span><strong>" + treinosSemana + "/" + treinosPrevistos + "</strong> treinos</span>" +
    "<span><strong>" + seqSemanas + "</strong> " + (seqSemanas === 1 ? "semana seguida" : "semanas seguidas") + "</span></div>" +
    (destaqueHome
      ? "<p class=\"resumo-destaque\">Destaque: <button type=\"button\" class=\"link-ex\" data-ir-ex=\"" + destaqueHome.ex.id +
        "\">" + esc(destaqueHome.ex.name) + "</button> · carga " + fmtDeltaNum(destaqueHome.dCarga, 1) + "kg · reps " +
        fmtDeltaNum(destaqueHome.dReps, 1) + "/sessão · 1RM " + fmtDeltaNum(destaqueHome.dRMpct, 1) + "%</p>"
      : "<p class=\"resumo-destaque\">Destaque: nenhum exercício progredindo agora — busque o topo da faixa para virar o jogo.</p>") +
    "<div class=\"chips-decisoes resumo-decisoes\" aria-label=\"Decisões das sessões da semana\">" +
    "<span class=\"selo up\">↑ subir · " + contDecSemana.up + "</span>" +
    "<span class=\"selo keep\">= manter · " + contDecSemana.keep + "</span>" +
    "<span class=\"selo down\">↓ reduzir · " + contDecSemana.down + "</span>" +
    "<span class=\"selo F\">F falha · " + contDecSemana.F + "</span></div>" +
    "<p class=\"muted grafico-nota\">Decisões desta semana (regra 2/2).</p></div>";

  // Prontos para subir (2/2) e topo 1/2.
  const canonicos = exerciciosCanonicos();
  const prontos = canonicos.filter((ex) => confirmacaoAtual(ex) === 2);
  const topo1 = canonicos.filter((ex) => confirmacaoAtual(ex) === 1);
  html += "<h3 class=\"grupo-titulo\">Progressão</h3><div class=\"card home-prog\">";
  if (!prontos.length && !topo1.length) {
    html += "<p class=\"vazio\">Ninguém no topo da faixa agora. Continue buscando o topo em todas as séries.</p>";
  } else {
    const linha = (ex, conf) => {
      const f = ultimaRealizada(ex.id);
      return "<button type=\"button\" class=\"home-prog-item\" data-ir-ex=\"" + ex.id +
        "\" aria-label=\"Ver " + esc(ex.name) + " na aba Treino\">" +
        "<span class=\"home-prog-nome\">" + esc(ex.name) + "</span>" +
        "<span class=\"selo " + (conf === 2 ? "up" : "keep") + "\">" + (conf === 2 ? "↑ 2/2" : "= 1/2") + "</span>" +
        "<span class=\"home-prog-detalhe\">" + (f ? rotuloSessao(f) + ": " + esc(fmtSessao(f)) : "") +
        (conf === 2 ? " · pronto para subir" : " · confirme o topo para subir") + "</span></button>";
    };
    if (prontos.length) html += "<p class=\"home-prog-titulo\">Prontos para subir ↑</p>" + prontos.map((ex) => linha(ex, 2)).join("");
    if (topo1.length) html += "<p class=\"home-prog-titulo\">Topo 1/2 — confirmar</p>" + topo1.map((ex) => linha(ex, 1)).join("");
  }
  html += "</div>";

  el.innerHTML = html;
  el.querySelectorAll("[data-ir-ex]").forEach((b) =>
    b.addEventListener("click", () => irParaExercicio(Number(b.dataset.irEx))));
  const btnTreino = el.querySelector("#home-abrir-treino");
  if (btnTreino) btnTreino.addEventListener("click", () => {
    diaSelecionado = btnTreino.dataset.homeDia;
    render();
    trocarView("treino");
  });
  const btnVerPeso = el.querySelector("#home-ver-peso");
  if (btnVerPeso) btnVerPeso.addEventListener("click", () => irParaPeso(null));
  const campoPesoHome = el.querySelector("#home-peso-kg");
  el.querySelectorAll("[data-home-peso-step]").forEach((b) =>
    b.addEventListener("click", () => {
      if (!campoPesoHome) return;
      const atual = Number(String(campoPesoHome.value).replace(",", ".")) || (ultimoPeso() ? ultimoPeso().kg : 0);
      campoPesoHome.value = Math.max(0, Math.round((atual + Number(b.dataset.homePesoStep)) * 10) / 10);
    }));
  const formPesoHome = el.querySelector("#form-peso-home");
  if (formPesoHome) formPesoHome.addEventListener("submit", (e) => {
    e.preventDefault();
    const msg = el.querySelector("#home-peso-msg");
    const kg = Number(String(campoPesoHome.value).replace(",", "."));
    if (!(kg >= 20 && kg <= 400)) { if (msg) msg.textContent = "Peso válido: 20 a 400 kg."; return; }
    const kgOk = Math.round(kg * 10) / 10;
    const hoje = hojeISO();
    const mesmoDia = state.weights.find((w) => w.date === hoje);
    if (mesmoDia) {
      mesmoDia.kg = kgOk; // mantém a observação já registrada
    } else {
      const novoId = state.weights.length ? Math.max(...state.weights.map((x) => Number(x.id) || 0)) + 1 : 1;
      state.weights.push({ id: novoId, date: hoje, kg: kgOk, note: null });
    }
    if (!saveState()) { if (msg) msg.textContent = "Não consegui salvar neste aparelho."; return; }
    render();
    mostrarToast("Peso salvo ✓");
  });
}

// ---------- Renderização ----------
const $ = (sel) => document.querySelector(sel);

function render() {
  renderHome();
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
    "vá em <strong>Guia → Dados neste aparelho → Importar backup</strong> e selecione o arquivo de backup uma vez para trazer suas sessões. " +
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
    irParaPeso(deHoje ? deHoje.id : null));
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
const ICONE_LIXEIRA = "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 6h18\"/><path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/><path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/><line x1=\"10\" x2=\"10\" y1=\"11\" y2=\"17\"/><line x1=\"14\" x2=\"14\" y1=\"11\" y2=\"17\"/></svg>";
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
          "<span>" + feitos + "/" + exercicios.length + " exercícios · volume: " + fmtVolume(vol) + "</span>" +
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

// ---------- Estatísticas (mesmo funcionamento do app do chat) ----------
// Sessão "realizada" no critério do chat: status done ou partial (129 nos
// dados do bloco de notas: 160 − 31 skipped). Partial sem reps conta como
// sessão, mas não entra em volume/reps/progressão.
function sessoesRealizadas() {
  return state.sessions.filter((s) => s.status === "done" || s.status === "partial");
}
function repsSessao(s) {
  return (s && s.reps ? s.reps : []).reduce((a, r) => a + (Number(r) || 0), 0);
}
function mapaCanonico() {
  const mapa = new Map();
  for (const c of exerciciosCanonicos()) {
    for (const v of exerciciosVinculados(c)) mapa.set(Number(v.id), c);
  }
  return mapa;
}
function canonicoDe(exerciseId) {
  return mapaCanonico().get(Number(exerciseId)) || exercicioPorId(exerciseId);
}
function irParaExercicio(exerciseId) {
  const ex = exercicioPorId(exerciseId);
  if (!ex) return;
  diaSelecionado = ex.dayKey;
  render();
  trocarView("treino");
  setTimeout(() => {
    const el = document.querySelector("[data-exercicio-id=\"" + ex.id + "\"]");
    if (el) {
      el.classList.add("destaque-stats");
      if (typeof el.scrollIntoView === "function") el.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => el.classList.remove("destaque-stats"), 2400);
    }
  }, 60);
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
function graficoBarrasGenerico(itens, fmtEixo, fmtValor, aria, altura) {
  // itens: [{rotulo, valor, atual}]
  const max = Math.max(...itens.map((s) => s.valor), 1);
  const W = 340, H = altura || 180, X0 = 44, X1 = W - 8, Y0 = 16, Y1 = H - 24;
  const y = (v) => Y1 - (v / max) * (Y1 - Y0);
  let grade = "";
  for (let i = 0; i <= 3; i++) {
    const v = (max / 3) * i;
    grade += "<line x1=\"" + X0 + "\" y1=\"" + y(v).toFixed(1) + "\" x2=\"" + X1 + "\" y2=\"" + y(v).toFixed(1) + "\" class=\"grafico-grade\"/>" +
      "<text x=\"" + (X0 - 5) + "\" y=\"" + (y(v) + 3).toFixed(1) + "\" text-anchor=\"end\" class=\"grafico-eixo\">" + fmtEixo(v) + "</text>";
  }
  const largura = (X1 - X0) / Math.max(itens.length, 1);
  const mostrarValor = itens.length <= 8;
  const barras = itens.map((s, i) => {
    const h = Math.max(s.valor > 0 ? 2 : 0, Y1 - y(s.valor));
    const x = X0 + i * largura + largura * 0.17;
    return "<rect x=\"" + x.toFixed(1) + "\" y=\"" + y(s.valor).toFixed(1) + "\" width=\"" + (largura * 0.66).toFixed(1) +
      "\" height=\"" + h.toFixed(1) + "\" rx=\"3\" class=\"barra-vol" + (s.atual ? " barra-atual" : "") + "\"/>" +
      (mostrarValor && s.valor > 0 ? "<text x=\"" + (x + largura * 0.33).toFixed(1) + "\" y=\"" + (y(s.valor) - 4).toFixed(1) + "\" text-anchor=\"middle\" class=\"grafico-valor\">" + fmtValor(s.valor) + "</text>" : "") +
      "<text x=\"" + (x + largura * 0.33).toFixed(1) + "\" y=\"" + (H - 8) + "\" text-anchor=\"middle\" class=\"grafico-rotulo\">" + s.rotulo + "</text>";
  }).join("");
  return "<svg class=\"grafico\" viewBox=\"0 0 " + W + " " + H + "\" aria-label=\"" + esc(aria) + "\">" + grade + barras + "</svg>";
}
function graficoVolumeSemanas() {
  // Volume por semana do programa, últimas 16 semanas.
  const atual = semanaAtualPrograma();
  const de = Math.max(1, atual - 15);
  const realizadas = sessoesRealizadas();
  const itens = [];
  for (let n = de; n <= atual; n++) {
    const vol = realizadas.filter((s) => semanaSessao(s) === n)
      .reduce((a, s) => a + volumeSessao(s), 0);
    itens.push({ rotulo: "S" + n, valor: vol, atual: n === atual });
  }
  const fmtEixoVol = (v) => String(Math.round(v));
  return graficoBarrasGenerico(itens, fmtEixoVol, fmtEixoVol, "Volume em séries por semana do programa", 118) +
    "<p class=\"muted grafico-nota\">Séries realizadas por semana do programa" + (de > 1 ? " (últimas 16)" : "") + ".</p>";
}
function graficoConstancia() {
  // Sessões realizadas por semana do programa (últimas 16).
  const atual = semanaAtualPrograma();
  const de = Math.max(1, atual - 15);
  const realizadas = sessoesRealizadas();
  const itens = [];
  for (let n = de; n <= atual; n++) {
    itens.push({
      rotulo: "S" + n,
      valor: realizadas.filter((s) => semanaSessao(s) === n).length,
      atual: n === atual
    });
  }
  return graficoBarrasGenerico(itens, (v) => String(Math.round(v)), (v) => String(Math.round(v)),
    "Sessões por semana do programa");
}
function decisaoEfetiva(sessao, mapa) {
  if (["up", "keep", "down", "F"].includes(sessao.decision)) return sessao.decision;
  if (!sessao.reps || !sessao.reps.length) return null;
  const ex = (mapa && mapa.get(Number(sessao.exerciseId))) || exercicioPorId(sessao.exerciseId);
  return ex ? estadoProgressao(ex, sessao).decisao : null;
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
  const medias = lista.map((w) => mediaMovel7(w));
  const valores = lista.flatMap((w, i) => [w.kg, medias[i]]);
  if (state.weightGoalKg) valores.push(state.weightGoalKg);
  let vMin = Math.min(...valores), vMax = Math.max(...valores);
  const folga = ((vMax - vMin) || 1) * 0.12;
  vMin -= folga; vMax += folga;
  const W = 340, H = 180, X0 = 38, X1 = W - 8, Y0 = 14, Y1 = H - 24;
  const px = (w) => X0 + ((parseData(w.date).getTime() - tMin) / tFaixa) * (X1 - X0);
  const py = (v) => Y1 - ((v - vMin) / (vMax - vMin)) * (Y1 - Y0);
  const pt = (w, v) => px(w).toFixed(1) + "," + py(v).toFixed(1);
  const linhaDia = lista.map((w) => pt(w, w.kg)).join(" ");
  const linhaMedia = lista.map((w, i) => pt(w, medias[i])).join(" ");
  const ultimo = lista[lista.length - 1];
  const primeiro = lista[0];
  const rotuloData = (w, ancora) => "<text x=\"" + px(w).toFixed(1) + "\" y=\"" + (H - 8) + "\" text-anchor=\"" + ancora + "\" class=\"grafico-rotulo\">" +
    fmtDataSessaoCurta({ date: w.date }) + "</text>";
  const metaHtml = state.weightGoalKg
    ? "<line x1=\"" + X0 + "\" y1=\"" + py(state.weightGoalKg).toFixed(1) + "\" x2=\"" + X1 + "\" y2=\"" + py(state.weightGoalKg).toFixed(1) + "\" class=\"linha-meta\"/>" +
      "<text x=\"" + X1 + "\" y=\"" + (py(state.weightGoalKg) - 4).toFixed(1) + "\" text-anchor=\"end\" class=\"grafico-meta-rotulo\">meta " + fmtKg(state.weightGoalKg) + "</text>"
    : "";
  const pontos = lista.map((w, i) =>
    "<circle cx=\"" + px(w).toFixed(1) + "\" cy=\"" + py(w.kg).toFixed(1) + "\" r=\"2.4\" class=\"ponto-dia\"/>" +
    "<circle cx=\"" + px(w).toFixed(1) + "\" cy=\"" + py(w.kg).toFixed(1) + "\" r=\"10\" class=\"ponto-hit\" data-info=\"" +
    esc(fmtDataSessaoCurta({ date: w.date }) + " · " + fmtKg(w.kg) + " · média 7d " + fmtKg(medias[i])) +
    "\" data-x=\"" + (px(w) / W * 100).toFixed(1) + "\" data-y=\"" + (py(w.kg) / H * 100).toFixed(1) + "\"/>").join("");
  const kgMin = Math.min(...lista.map((w) => w.kg));
  const kgMax = Math.max(...lista.map((w) => w.kg));
  return "<div class=\"grafico-wrap\"><svg class=\"grafico\" viewBox=\"0 0 " + W + " " + H + "\" aria-label=\"Evolução do peso corporal\">" +
    gradeEixos(W, H, X0, X1, Y0, Y1, vMin, vMax, (v) => fmtKgCurto(v)) +
    metaHtml +
    "<polyline points=\"" + linhaDia + "\" fill=\"none\" class=\"linha-peso-dia\"/>" +
    "<polyline points=\"" + linhaMedia + "\" fill=\"none\" class=\"linha-media7\"/>" +
    pontos +
    "<circle cx=\"" + px(ultimo).toFixed(1) + "\" cy=\"" + py(ultimo.kg).toFixed(1) + "\" r=\"3.5\" class=\"ponto-peso\"/>" +
    rotuloData(primeiro, "start") + rotuloData(ultimo, "end") + "</svg>" +
    "<div class=\"grafico-tooltip\" id=\"peso-tooltip\" hidden></div></div>" +
    "<p class=\"muted grafico-nota\">Linha fina: peso do dia · linha grossa: média móvel de 7 dias. No período: mínimo <strong>" +
    fmtKg(kgMin) + "</strong> · máximo <strong>" + fmtKg(kgMax) + "</strong>. Toque num ponto para ver os valores.</p>";
}
function semanasPeso() {
  // Agrupa os registros por semana do calendário (segunda a domingo) e
  // calcula a média da semana e a variação vs. a semana anterior com dados.
  const porSemana = new Map();
  for (const w of pesosOrdenados()) {
    const ini = inicioSemana(parseData(w.date));
    const chave = ini.getFullYear() + "-" + String(ini.getMonth() + 1).padStart(2, "0") + "-" + String(ini.getDate()).padStart(2, "0");
    if (!porSemana.has(chave)) porSemana.set(chave, { ini, soma: 0, n: 0 });
    const s = porSemana.get(chave);
    s.soma += w.kg; s.n++;
  }
  const lista = Array.from(porSemana.values()).sort((a, b) => a.ini - b.ini)
    .map((s) => ({ ini: s.ini, n: s.n, media: s.soma / s.n }));
  lista.forEach((s, i) => { s.variacao = i > 0 ? s.media - lista[i - 1].media : null; });
  return lista;
}
function rotuloSemanaPeso(ini) {
  return String(ini.getDate()).padStart(2, "0") + "/" + String(ini.getMonth() + 1).padStart(2, "0");
}
function graficoMediasSemanaisPeso() {
  const semanas = semanasPeso().slice(-12);
  if (semanas.length < 2) return "<p class=\"vazio\">Registre o peso em semanas diferentes para ver as médias semanais.</p>";
  const medias = semanas.map((s) => s.media);
  let vMin = Math.min(...medias), vMax = Math.max(...medias);
  if (state.weightGoalKg) { vMin = Math.min(vMin, state.weightGoalKg); vMax = Math.max(vMax, state.weightGoalKg); }
  const folga = ((vMax - vMin) || 1) * 0.18;
  vMin -= folga; vMax += folga;
  const W = 340, H = 150, X0 = 38, X1 = W - 8, Y0 = 16, Y1 = H - 22;
  const y = (v) => Y1 - ((v - vMin) / ((vMax - vMin) || 1)) * (Y1 - Y0);
  const largura = (X1 - X0) / semanas.length;
  const mostrarValor = semanas.length <= 8;
  const barras = semanas.map((s, i) => {
    const x = X0 + i * largura + largura * 0.17;
    const atual = i === semanas.length - 1;
    return "<rect x=\"" + x.toFixed(1) + "\" y=\"" + y(s.media).toFixed(1) + "\" width=\"" + (largura * 0.66).toFixed(1) +
      "\" height=\"" + Math.max(2, Y1 - y(s.media)).toFixed(1) + "\" rx=\"3\" class=\"barra-vol" + (atual ? " barra-atual" : "") +
      "\" data-semana=\"" + rotuloSemanaPeso(s.ini) + "\" data-media=\"" + s.media.toFixed(2) + "\"/>" +
      ((mostrarValor || atual) ? "<text x=\"" + (x + largura * 0.33).toFixed(1) + "\" y=\"" + (y(s.media) - 4).toFixed(1) +
        "\" text-anchor=\"middle\" class=\"grafico-valor\">" + fmtKgCurto(s.media) + "</text>" : "") +
      "<text x=\"" + (x + largura * 0.33).toFixed(1) + "\" y=\"" + (H - 7) + "\" text-anchor=\"middle\" class=\"grafico-rotulo\">" +
      rotuloSemanaPeso(s.ini) + "</text>";
  }).join("");
  const metaHtml = state.weightGoalKg
    ? "<line x1=\"" + X0 + "\" y1=\"" + y(state.weightGoalKg).toFixed(1) + "\" x2=\"" + X1 + "\" y2=\"" + y(state.weightGoalKg).toFixed(1) + "\" class=\"linha-meta\"/>" +
      "<text x=\"" + X1 + "\" y=\"" + (y(state.weightGoalKg) - 4).toFixed(1) + "\" text-anchor=\"end\" class=\"grafico-meta-rotulo grafico-meta-halo\">meta " + fmtKg(state.weightGoalKg) + "</text>"
    : "";
  const ultima = semanas[semanas.length - 1];
  return "<svg class=\"grafico grafico-compacto\" viewBox=\"0 0 " + W + " " + H + "\" aria-label=\"Médias semanais do peso corporal\">" +
    gradeEixos(W, H, X0, X1, Y0, Y1, vMin, vMax, (v) => fmtKgCurto(v)) + barras + metaHtml + "</svg>" +
    "<p class=\"muted grafico-nota\">Média dos registros de cada semana (seg–dom). Última semana (" + rotuloSemanaPeso(ultima.ini) +
    "): <strong>" + fmtKg(ultima.media) + "</strong> em " + ultima.n + (ultima.n === 1 ? " registro" : " registros") + ".</p>";
}
function graficoVariacaoSemanalPeso() {
  const semanas = semanasPeso().filter((s) => s.variacao != null).slice(-12);
  if (!semanas.length) return "<p class=\"vazio\">Registre o peso em semanas diferentes para ver a variação semanal.</p>";
  const maxAbs = Math.max(...semanas.map((s) => Math.abs(s.variacao)), 0.2);
  const W = 340, H = 150, X0 = 38, X1 = W - 8, Y0 = 16, Y1 = H - 26;
  const yZero = (Y0 + Y1) / 2;
  const escala = ((Y1 - Y0) / 2) / maxAbs;
  const y = (v) => yZero - v * escala;
  const largura = (X1 - X0) / semanas.length;
  const mostrarValor = semanas.length <= 8;
  let grade = "";
  [maxAbs, 0, -maxAbs].forEach((v) => {
    grade += "<line x1=\"" + X0 + "\" y1=\"" + y(v).toFixed(1) + "\" x2=\"" + X1 + "\" y2=\"" + y(v).toFixed(1) +
      "\" class=\"" + (v === 0 ? "grafico-zero" : "grafico-grade") + "\"/>" +
      "<text x=\"" + (X0 - 5) + "\" y=\"" + (y(v) + 3).toFixed(1) + "\" text-anchor=\"end\" class=\"grafico-eixo\">" +
      (v === 0 ? "0" : fmtVariacao(v).replace(" kg", "")) + "</text>";
  });
  const barras = semanas.map((s, i) => {
    const x = X0 + i * largura + largura * 0.17;
    const yTopo = Math.min(yZero, y(s.variacao));
    const h = Math.max(2, Math.abs(y(s.variacao) - yZero));
    const yValor = s.variacao >= 0 ? y(s.variacao) - 4 : yZero + 12;
    return "<rect x=\"" + x.toFixed(1) + "\" y=\"" + yTopo.toFixed(1) + "\" width=\"" + (largura * 0.66).toFixed(1) +
      "\" height=\"" + h.toFixed(1) + "\" rx=\"3\" class=\"" + (s.variacao > 0 ? "barra-var-pos" : "barra-var-neg") +
      "\" data-semana=\"" + rotuloSemanaPeso(s.ini) + "\" data-variacao=\"" + s.variacao.toFixed(2) + "\"/>" +
      ((mostrarValor || i === semanas.length - 1) ? "<text x=\"" + (x + largura * 0.33).toFixed(1) + "\" y=\"" + yValor.toFixed(1) +
        "\" text-anchor=\"middle\" class=\"grafico-valor\">" + fmtVariacao(s.variacao).replace(" kg", "") + "</text>" : "") +
      "<text x=\"" + (x + largura * 0.33).toFixed(1) + "\" y=\"" + (H - 7) + "\" text-anchor=\"middle\" class=\"grafico-rotulo\">" +
      rotuloSemanaPeso(s.ini) + "</text>";
  }).join("");
  const ultima = semanas[semanas.length - 1];
  return "<svg class=\"grafico grafico-compacto\" viewBox=\"0 0 " + W + " " + H + "\" aria-label=\"Variação semanal do peso corporal\">" +
    grade + barras + "</svg>" +
    "<p class=\"muted grafico-nota\">Diferença da média da semana para a semana anterior com registros. Última (" + rotuloSemanaPeso(ultima.ini) +
    "): <strong>" + fmtVariacao(ultima.variacao) + "</strong>.</p>";
}
function ligarTooltipGrafico(wrap, seletorTooltip) {
  const tip = wrap.querySelector(seletorTooltip);
  if (!tip) return;
  wrap.querySelectorAll(".ponto-hit").forEach((p) => {
    const mostrar = () => {
      tip.textContent = p.dataset.info;
      tip.hidden = false;
      const wrapW = wrap.clientWidth || 320;
      const tw = tip.offsetWidth || 160;
      let leftPx = ((Number(p.dataset.x) || 50) / 100) * wrapW;
      leftPx = Math.min(Math.max(leftPx, tw / 2 + 4), Math.max(tw / 2 + 4, wrapW - tw / 2 - 4));
      tip.style.left = leftPx + "px";
      tip.style.top = p.dataset.y + "%";
    };
    p.addEventListener("click", mostrar);
    p.addEventListener("pointerover", mostrar);
  });
}
function recordeDo(exerciseId) {
  let melhor = null;
  for (const s of sessoesDo(exerciseId)) {
    if (s.loadKg == null || s.status === "skipped" || !s.reps || !s.reps.length) continue;
    const repsTotal = repsSessao(s);
    if (!melhor || s.loadKg > melhor.loadKg ||
        (s.loadKg === melhor.loadKg && repsTotal > melhor.repsTotal)) {
      melhor = { loadKg: s.loadKg, repsTotal, sessao: s };
    }
  }
  return melhor;
}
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
let evolucaoStatsId = null;
function graficoEvolucaoExercicio(ex) {
  const pontos = sessoesDo(ex.id)
    .filter((s) => s.loadKg != null && s.status !== "skipped" && s.reps && s.reps.length);
  if (pontos.length < 2) return "<p class=\"vazio\">Registre 2+ sessões com carga para ver a evolução.</p>";
  const cargas = pontos.map((s) => s.loadKg);
  const rms = pontos.map((s) => umRM(s));
  let vMin = Math.min(...cargas), vMax = Math.max(...rms);
  const folga = ((vMax - vMin) || 1) * 0.12;
  vMin -= folga; vMax += folga;
  const W = 340, H = 122, X0 = 38, X1 = W - 8, Y0 = 14, Y1 = H - 24;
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
  const hits = pontos.map((s, i) =>
    "<circle cx=\"" + px(i).toFixed(1) + "\" cy=\"" + py(s.loadKg).toFixed(1) + "\" r=\"2.4\" class=\"ponto-dia\"/>" +
    "<circle cx=\"" + px(i).toFixed(1) + "\" cy=\"" + py(s.loadKg).toFixed(1) + "\" r=\"10\" class=\"ponto-hit\" data-info=\"" +
    esc(rotuloSessao(s) + " · " + fmtCarga(s) + " · " + s.reps.join("/") + " · 1RM " + fmtKg(umRM(s)) + " · " + fmtDataSessaoCurta(s)) +
    "\" data-x=\"" + (px(i) / W * 100).toFixed(1) + "\" data-y=\"" + (py(s.loadKg) / H * 100).toFixed(1) + "\"/>").join("");
  return "<div class=\"grafico-wrap\"><svg class=\"grafico\" viewBox=\"0 0 " + W + " " + H + "\" aria-label=\"Evolução de carga de " + esc(ex.name) + "\">" +
    gradeEixos(W, H, X0, X1, Y0, Y1, vMin, vMax, (v) => fmtKgCurto(v)) +
    "<polyline points=\"" + linhaCarga + "\" fill=\"none\" class=\"linha-carga\"/>" +
    "<polyline points=\"" + linhaRM + "\" fill=\"none\" class=\"linha-rm\"/>" +
    hits +
    "<circle cx=\"" + px(pontos.length - 1).toFixed(1) + "\" cy=\"" + py(ult.loadKg).toFixed(1) + "\" r=\"3.5\" class=\"ponto-peso\"/>" +
    rotulos + "</svg>" +
    "<div class=\"grafico-tooltip\" id=\"evo-tooltip\" hidden></div></div>" +
    "<p class=\"muted grafico-nota\">Cheia: carga · tracejada: 1RM (Epley). Toque num ponto.</p>";
}
function renderEvolucaoStats() {
  const el = $("#evolucao-conteudo");
  if (!el) return;
  const ex = exercicioPorId(evolucaoStatsId);
  if (!ex) { el.innerHTML = ""; return; }
  const feita = ultimaRealizada(ex.id);
  const rmAtual = feita ? umRM(feita) : null;
  const rmMelhor = melhor1RM(ex.id);
  el.innerHTML = "<p class=\"ultima\">Última: <strong>" + (feita ? esc(fmtSessao(feita)) : "sem registro") + "</strong>" +
    (rmAtual != null ? " · 1RM estimado: <strong>" + fmtKg(rmAtual) + "</strong>" : "") +
    (rmMelhor != null ? " · melhor 1RM: <strong>" + fmtKg(rmMelhor) + "</strong>" : "") + "</p>" +
    graficoEvolucaoExercicio(ex);
  ligarTooltipGrafico(el, "#evo-tooltip");
}
function sparklineMini(exercicio) {
  const sessoes = sessoesDo(exercicio.id)
    .filter((s) => s.loadKg != null && s.status !== "skipped" && s.reps && s.reps.length);
  if (sessoes.length < 2) return "";
  const valores = sessoes.map((s) => s.loadKg);
  const min = Math.min(...valores), max = Math.max(...valores);
  const faixa = max - min || 1;
  const W = 320, X0 = 6, X1 = W - 6, Y0 = 4, Y1 = 28;
  const pts = sessoes.map((s, i) => [
    X0 + (i / (sessoes.length - 1)) * (X1 - X0),
    Y1 - ((s.loadKg - min) / faixa) * (Y1 - Y0)
  ]);
  const coords = pts.map((pt) => pt[0].toFixed(1) + "," + pt[1].toFixed(1)).join(" ");
  const ultimo = pts[pts.length - 1];
  return "<svg class=\"spark spark-mini\" viewBox=\"0 0 " + W + " 32\" aria-hidden=\"true\">" +
    "<polyline points=\"" + coords + "\" fill=\"none\" stroke-width=\"2\"/>" +
    "<circle cx=\"" + ultimo[0].toFixed(1) + "\" cy=\"" + ultimo[1].toFixed(1) + "\" r=\"3\"/></svg>";
}
let buscaCargaTxt = "";
function renderCargaLista() {
  const el = $("#carga-lista");
  if (!el) return;
  const termo = chaveNome(buscaCargaTxt || "");
  const canonicos = exerciciosCanonicos()
    .filter((ex) => {
      if (!termo) return true;
      const diasTxt = exerciciosVinculados(ex)
        .map((v) => diaInfo(v.dayKey).nome + " " + diaInfo(v.dayKey).curto + " " + v.dayKey).join(" ");
      return chaveNome(ex.name).includes(termo) ||
        chaveNome(ex.groupName).includes(termo) ||
        chaveNome(diasTxt).includes(termo);
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);
  if (!canonicos.length) {
    el.innerHTML = "<p class=\"vazio\">Nenhum exercício encontrado para essa busca.</p>";
    return;
  }
  el.innerHTML = canonicos.map((ex) => {
    const comCarga = sessoesDo(ex.id)
      .filter((s) => s.loadKg != null && s.status !== "skipped" && s.reps && s.reps.length);
    const atual = comCarga.length ? comCarga[comCarga.length - 1] : null;
    const primeira = comCarga.length ? comCarga[0] : null;
    const rm = atual ? umRM(atual) : null;
    const variacao = atual && primeira ? atual.loadKg - primeira.loadKg : null;
    return "<button type=\"button\" class=\"carga-item\" data-ir-ex=\"" + ex.id + "\" aria-label=\"Ver " + esc(ex.name) + " na aba Treino\">" +
      "<span class=\"carga-topo\"><span class=\"carga-nome\">" + esc(ex.name) + "</span>" +
      "<span class=\"carga-atual\">" + (atual ? fmtKg(atual.loadKg) + (atual.perSide ? " c" : "") : "sem carga") + "</span></span>" +
      "<span class=\"ex-meta\">" + diasVinculadosTxt(ex) + " · " + esc(ex.groupName) + "</span>" +
      sparklineMini(ex) +
      "<span class=\"carga-detalhes\">" +
      (rm != null ? "1RM ≈ <strong>" + fmtKg(rm) + "</strong>" : "1RM —") +
      " · variação desde a 1ª sessão: <strong>" + (variacao != null ? fmtVariacao(variacao) : "—") + "</strong>" +
      "</span></button>";
  }).join("");
  el.querySelectorAll("[data-ir-ex]").forEach((b) =>
    b.addEventListener("click", () => irParaExercicio(Number(b.dataset.irEx))));
}

// ---------- Progresso quantitativo (carga e repetições) ----------
// O volume (séries) tende a ficar igual; progredir é subir a carga ou as
// repetições. Compara as últimas 3 sessões realizadas com as 3 anteriores.
function fmtDeltaNum(v, casas) {
  const r = Math.round(v * Math.pow(10, casas)) / Math.pow(10, casas);
  const sinal = r > 0 ? "+" : "";
  return sinal + r.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}
function progressoQuantitativo(ex) {
  const lista = sessoesDo(ex.id)
    .filter((s) => s.status !== "skipped" && s.reps && s.reps.length && s.loadKg != null);
  if (lista.length < 4) return null;
  const recentes = lista.slice(-3);
  const anteriores = lista.slice(-6, -3);
  const media = (arr, f) => arr.reduce((acc, s) => acc + f(s), 0) / arr.length;
  const dCarga = media(recentes, (s) => Number(s.loadKg)) - media(anteriores, (s) => Number(s.loadKg));
  const dReps = media(recentes, (s) => repsSessao(s)) - media(anteriores, (s) => repsSessao(s));
  const rmRec = media(recentes, (s) => umRM(s) || 0);
  const rmAnt = media(anteriores, (s) => umRM(s) || 0);
  const dRMpct = rmAnt > 0 ? (rmRec - rmAnt) / rmAnt * 100 : 0;
  let classe;
  if (dRMpct <= -1.5 || dCarga < 0 || (dCarga <= 0 && dReps <= -2)) classe = "atencao";
  else if (dRMpct >= 1.5 || (dCarga > 0 && dReps >= -1) || (dCarga >= 0 && dReps >= 2)) classe = "progredindo";
  else classe = "estavel";
  // Parado na mesma carga nas últimas 3 sessões (sem 2/2 e sem ganho de reps)
  // entra em atenção.
  const ultimas3 = lista.slice(-3);
  const travado = ultimas3.length === 3 && ultimas3[0].loadKg != null &&
    mesmaCarga(ultimas3[0], ultimas3[1]) && mesmaCarga(ultimas3[1], ultimas3[2]) &&
    estadoProgressao(ex, lista[lista.length - 1]).decisao !== "up";
  if (travado && classe === "estavel" && dReps < 1) classe = "atencao";
  return { ex, dCarga, dReps, dRMpct, classe, travado, nRec: recentes.length, nAnt: anteriores.length,
    perSide: !!recentes[recentes.length - 1].perSide };
}
const PQ_ROTULO = { progredindo: "Progredindo", estavel: "Estável", atencao: "Atenção" };
let pqExpandido = false;
let listaExerciciosAberta = false;
function itensProgressoQuantitativo(canonicos) {
  const itens = canonicos.map((ex) => progressoQuantitativo(ex)).filter(Boolean);
  const ordemClasse = { progredindo: 0, estavel: 1, atencao: 2 };
  itens.sort((a, b) => (ordemClasse[a.classe] - ordemClasse[b.classe]) || (b.dRMpct - a.dRMpct));
  return itens;
}
let pqAmpliados = new Set();
function itemProgressoHtml(i) {
  const ampliado = pqAmpliados.has(Number(i.ex.id));
  const seloClasse = i.classe === "progredindo" ? "prog" : i.classe === "estavel" ? "est" : "aten";
  return "<div class=\"card stats-item pq-item\" data-pq-classe=\"" + i.classe + "\" data-pq-ex=\"" + i.ex.id + "\">" +
    "<span class=\"stats-item-topo\"><span class=\"ex-nome\">" + esc(i.ex.name) + "</span>" +
    "<span class=\"pq-acoes\"><span class=\"selo pq-" + seloClasse + "\">" + PQ_ROTULO[i.classe] + "</span>" +
    "<span class=\"pq-delta-principal " + (i.dRMpct > 0 ? "pos" : i.dRMpct < 0 ? "neg" : "") + "\">1RM " +
    fmtDeltaNum(i.dRMpct, 1) + "%</span>" +
    "<button type=\"button\" class=\"btn-ampliar\" data-pq-ampliar=\"" + i.ex.id + "\" aria-expanded=\"" +
    (ampliado ? "true" : "false") + "\" aria-label=\"" + (ampliado ? "Recolher detalhes de " : "Ampliar detalhes de ") + esc(i.ex.name) + "\">" +
    (ampliado ? "Recolher" : "Ampliar") + "</button></span></span>" +
    (ampliado
      ? "<button type=\"button\" class=\"pq-detalhe-btn\" data-ir-ex=\"" + i.ex.id +
        "\" aria-label=\"Ver " + esc(i.ex.name) + " na aba Treino\">" +
        "<span class=\"ultima pq-deltas\">carga <strong>" + fmtDeltaNum(i.dCarga, 1) + "kg" + (i.perSide ? " c" : "") +
        "</strong> · reps <strong>" + fmtDeltaNum(i.dReps, 1) + "/sessão</strong> · 1RM <strong>" +
        fmtDeltaNum(i.dRMpct, 1) + "%</strong>" +
        (i.travado && i.classe === "atencao" ? " · mesma carga 3×" : "") +
        " · últimas " + i.nRec + " sessões vs. " + i.nAnt + " anteriores</span>" +
        "<span class=\"decisao-ir\">Ver no Treino →</span></button>"
      : "") +
    "</div>";
}
function chipProgressaoHtml(ex, conf) {
  const f = ultimaRealizada(ex.id);
  return "<button type=\"button\" class=\"chip-prog\" data-ir-ex=\"" + ex.id +
    "\" aria-label=\"Ver " + esc(ex.name) + " na aba Treino\">" +
    "<span class=\"selo " + (conf === 2 ? "up" : "keep") + "\">" + (conf === 2 ? "↑ 2/2" : "= 1/2") + "</span> " +
    esc(ex.name) + (f ? " · " + esc(fmtSessao(f)) : "") + "</button>";
}

// ---------- Progresso geral e por grupo (1RM médio por semana) ----------
// Melhor 1RM estimado do exercício numa semana do programa (sessões
// realizadas com carga). É a base dos gráficos de progresso: como o volume
// em séries tende a ficar igual, quem mostra evolução é o 1RM (carga+reps).
function melhor1RMSemana(ex, semana) {
  let melhor = null;
  for (const s of sessoesDo(ex.id)) {
    if (s.status === "skipped" || !s.reps || !s.reps.length || s.loadKg == null) continue;
    if (semanaSessao(s) !== semana) continue;
    const v = umRM(s);
    if (v != null && (melhor == null || v > melhor)) melhor = v;
  }
  return melhor;
}
function progressoGeralSemanas(canonicos) {
  // Por semana do programa: média, entre os exercícios com sessão realizada
  // na semana, do melhor 1RM da semana de cada exercício.
  const atual = semanaAtualPrograma();
  const pontos = [];
  for (let n = 1; n <= atual; n++) {
    const valores = [];
    for (const ex of canonicos) {
      const v = melhor1RMSemana(ex, n);
      if (v != null) valores.push(v);
    }
    if (valores.length) {
      pontos.push({ semana: n, media: valores.reduce((a, v) => a + v, 0) / valores.length, n: valores.length });
    }
  }
  return pontos;
}
function graficoProgressoGeral(canonicos) {
  const pontos = progressoGeralSemanas(canonicos);
  if (pontos.length < 2) {
    return "<p class=\"vazio\">Registre sessões com carga em semanas diferentes para ver o progresso geral.</p>";
  }
  const primeira = pontos[0], ultima = pontos[pontos.length - 1];
  const variacao = primeira.media > 0 ? (ultima.media - primeira.media) / primeira.media * 100 : 0;
  const W = 340, H = 128, X0 = 38, X1 = W - 8, Y0 = 12, Y1 = H - 22;
  let vMin = Math.min(...pontos.map((p) => p.media)), vMax = Math.max(...pontos.map((p) => p.media));
  const folga = ((vMax - vMin) || 1) * 0.15;
  vMin -= folga; vMax += folga;
  const px = (i) => X0 + (i / (pontos.length - 1)) * (X1 - X0);
  const py = (v) => Y1 - ((v - vMin) / (vMax - vMin)) * (Y1 - Y0);
  const linha = pontos.map((p, i) => px(i).toFixed(1) + "," + py(p.media).toFixed(1)).join(" ");
  const passo = pontos.length <= 8 ? 1 : Math.ceil(pontos.length / 8);
  const rotulos = pontos.map((p, i) => {
    if (i % passo !== 0 && i !== pontos.length - 1) return "";
    return "<text x=\"" + px(i).toFixed(1) + "\" y=\"" + (H - 8) + "\" text-anchor=\"middle\" class=\"grafico-rotulo\">S" + p.semana + "</text>";
  }).join("");
  const hits = pontos.map((p, i) =>
    "<circle cx=\"" + px(i).toFixed(1) + "\" cy=\"" + py(p.media).toFixed(1) + "\" r=\"2.4\" class=\"ponto-dia\"/>" +
    "<circle cx=\"" + px(i).toFixed(1) + "\" cy=\"" + py(p.media).toFixed(1) + "\" r=\"10\" class=\"ponto-hit\" data-info=\"" +
    esc("Semana " + p.semana + " · 1RM médio " + fmtKg(p.media) + " · " + p.n + (p.n === 1 ? " exercício" : " exercícios")) +
    "\" data-x=\"" + (px(i) / W * 100).toFixed(1) + "\" data-y=\"" + (py(p.media) / H * 100).toFixed(1) + "\"/>").join("");
  return "<div class=\"grafico-wrap\"><svg class=\"grafico grafico-progresso-geral\" viewBox=\"0 0 " + W + " " + H + "\" height=\"" + H +
    "\" aria-label=\"Progresso geral: 1RM médio estimado por semana do programa\">" +
    gradeEixos(W, H, X0, X1, Y0, Y1, vMin, vMax, (v) => fmtKgCurto(v)) +
    "<polyline points=\"" + linha + "\" fill=\"none\" class=\"linha-media7\"/>" + hits +
    "<circle cx=\"" + px(pontos.length - 1).toFixed(1) + "\" cy=\"" + py(ultima.media).toFixed(1) + "\" r=\"3.5\" class=\"ponto-peso\"/>" +
    rotulos + "</svg>" +
    "<div class=\"grafico-tooltip\" id=\"prog-geral-tooltip\" hidden></div></div>" +
    "<p class=\"muted grafico-nota\">1RM médio dos exercícios treinados em cada semana. Da S" + primeira.semana +
    " à S" + ultima.semana + ": <strong class=\"prog-variacao\" data-variacao=\"" + variacao.toFixed(1) + "\">" +
    fmtDeltaNum(variacao, 1) + "%</strong> (" + fmtKg(primeira.media) + " → " + fmtKg(ultima.media) + ")." +
    (ultima.semana === semanaAtualPrograma() && ultima.n < primeira.n
      ? " A semana atual ainda está parcial (" + ultima.n + (ultima.n === 1 ? " exercício" : " exercícios") + "), então compare com cautela."
      : "") +
    " Toque num ponto.</p>";
}
let periodoGrupoProg = "3"; // "3" | "6" | "s1"
function periodosGrupoProg() {
  const atual = semanaAtualPrograma();
  const faixa = (ini, fim) => {
    const out = [];
    for (let n = ini; n <= fim; n++) if (n >= 1) out.push(n);
    return out;
  };
  if (periodoGrupoProg === "6") {
    return { recentes: faixa(atual - 5, atual), anteriores: faixa(atual - 11, atual - 6),
      rotulo: "últimas 6 semanas do programa vs. 6 anteriores" };
  }
  if (periodoGrupoProg === "s1") {
    // Primeiras 3 semanas fechadas vs. últimas 3 fechadas (a atual, parcial, fica fora).
    const fechadas = faixa(1, atual - 1);
    const recentes = fechadas.slice(-3);
    const anteriores = fechadas.filter((n) => !recentes.includes(n)).slice(0, 3);
    return { recentes, anteriores, rotulo: "últimas 3 semanas fechadas vs. primeiras 3 (desde a Semana 1)" };
  }
  return { recentes: faixa(atual - 2, atual), anteriores: faixa(atual - 5, atual - 3),
    rotulo: "últimas 3 semanas do programa vs. 3 anteriores" };
}
function progressoPorGrupo(canonicos) {
  // Variação % do 1RM médio de cada grupo no período selecionado. Só
  // exercícios com 1RM nos dois períodos entram, para a comparação ser justa.
  const { recentes, anteriores } = periodosGrupoProg();
  if (!recentes.length || !anteriores.length) return [];
  const mediaPeriodo = (ex, semanas) => {
    const valores = semanas.map((n) => melhor1RMSemana(ex, n)).filter((v) => v != null);
    return valores.length ? valores.reduce((a, v) => a + v, 0) / valores.length : null;
  };
  const porGrupo = new Map();
  for (const ex of canonicos) {
    const rec = mediaPeriodo(ex, recentes);
    const ant = mediaPeriodo(ex, anteriores);
    if (rec == null || ant == null || ant <= 0) continue;
    if (!porGrupo.has(ex.groupName)) porGrupo.set(ex.groupName, []);
    porGrupo.get(ex.groupName).push((rec - ant) / ant * 100);
  }
  return Array.from(porGrupo.entries())
    .map(([grupo, vars]) => ({ grupo, variacao: vars.reduce((a, v) => a + v, 0) / vars.length, n: vars.length }))
    .sort((a, b) => b.variacao - a.variacao);
}
function graficoProgressoPorGrupo(canonicos) {
  const periodos = periodosGrupoProg();
  const seletor = "<div class=\"cfg-segmentos periodo-grupo\" role=\"group\" aria-label=\"Período do progresso por grupo\">" +
    [["3", "3 sem × 3 sem"], ["6", "6 sem × 6 sem"], ["s1", "Desde a Semana 1"]].map(([v, rot]) =>
      "<button type=\"button\" class=\"cfg-seg" + (periodoGrupoProg === v ? " ativa" : "") +
      "\" data-periodo-grupo=\"" + v + "\" aria-pressed=\"" + (periodoGrupoProg === v ? "true" : "false") + "\">" + rot + "</button>").join("") + "</div>";
  const grupos = progressoPorGrupo(canonicos);
  if (!grupos.length) {
    return seletor + "<p class=\"vazio\">Sem dados suficientes neste período (" + periodos.rotulo + "). Treine mais algumas semanas ou escolha outro período.</p>";
  }
  const maxAbs = Math.max(...grupos.map((g) => Math.abs(g.variacao)), 1);
  const linhas = grupos.map((g) => {
    const largura = Math.max(2, Math.abs(g.variacao) / maxAbs * 50);
    const positiva = g.variacao >= 0;
    return "<div class=\"grupo-prog\" data-grupo=\"" + esc(g.grupo) + "\" data-variacao=\"" + g.variacao.toFixed(1) + "\">" +
      "<span class=\"grupo-prog-nome\">" + esc(g.grupo) + "</span>" +
      "<span class=\"grupo-prog-trilha\"><span class=\"grupo-prog-zero\"></span>" +
      "<span class=\"grupo-prog-barra " + (positiva ? "pos" : "neg") + "\" style=\"" +
      (positiva ? "left:50%;width:" + largura.toFixed(1) + "%" : "right:50%;width:" + largura.toFixed(1) + "%") + "\"></span></span>" +
      "<span class=\"grupo-prog-valor " + (positiva ? "pos" : "neg") + "\">" + fmtDeltaNum(g.variacao, 1) + "%</span></div>";
  }).join("");
  return seletor + "<div class=\"grupos-prog\">" + linhas + "</div>" +
    "<p class=\"muted grafico-nota\">Variação do 1RM médio: " + periodos.rotulo + ", por grupo muscular.</p>";
}
// Incremento para a carga sugerida (mesma lógica do registro, sem depender
// do liga/desliga do aumento automático: aqui é só a sugestão para decidir).
function incrementoPadrao(base) {
  if (!base || base.loadKg == null) return 0;
  const modo = state.settings.incrementMode;
  if (modo === "1") return 1;
  if (modo === "2.5") return 2.5;
  if ((base.perSide && base.loadKg <= 20) || base.loadKg <= 15) return 1;
  return 2.5;
}
let decisoesAmpliadas = new Set();
function linhaDecisaoHtml(ex, detalhe, seloClasse, seloTxt, chave) {
  const ampliada = decisoesAmpliadas.has(chave);
  return "<div class=\"decisao-item\" data-decisao=\"" + chave + "\">" +
    "<span class=\"decisao-topo\"><span class=\"decisao-nome\">" + esc(ex.name) + "</span>" +
    "<span class=\"decisao-acoes\"><span class=\"selo " + seloClasse + "\">" + seloTxt + "</span>" +
    "<button type=\"button\" class=\"btn-ampliar\" data-decisao-ampliar=\"" + chave + "\" aria-expanded=\"" +
    (ampliada ? "true" : "false") + "\" aria-label=\"" + (ampliada ? "Recolher detalhes de " : "Ampliar detalhes de ") + esc(ex.name) + "\">" +
    (ampliada ? "Recolher" : "Ampliar") + "</button></span></span>" +
    (ampliada
      ? "<button type=\"button\" class=\"decisao-detalhe-btn\" data-ir-ex=\"" + ex.id +
        "\" aria-label=\"Ver " + esc(ex.name) + " na aba Treino\">" +
        "<span class=\"decisao-detalhe\">" + detalhe + "</span>" +
        "<span class=\"decisao-ir\">Ver no Treino →</span></button>"
      : "") +
    "</div>";
}
function cartaoDecisoesHtml(canonicos, prontos, topo1, itens) {
  const atencao = itens.filter((i) => i.classe === "atencao");
  let html = "<h4 class=\"grafico-subtitulo\">Decisões</h4><div class=\"card decisoes-card\">";
  html += "<p class=\"home-prog-titulo\">Prontos para subir ↑</p>";
  html += prontos.length ? prontos.map((ex) => {
    const f = ultimaRealizada(ex.id);
    const sugerida = f && f.loadKg != null ? f.loadKg + incrementoPadrao(f) : null;
    const detalhe = f
      ? rotuloSessao(f) + ": <strong>" + esc(fmtCarga(f)) + "</strong> · " + f.reps.join("/") +
        (sugerida != null ? " → sugerido: <strong>" + fmtKg(sugerida) + (f.perSide ? " c" : "") + "</strong>" : "")
      : "";
    return linhaDecisaoHtml(ex, detalhe, "up", "↑ 2/2", "pronto-" + ex.id);
  }).join("") : "<p class=\"vazio decisoes-vazio\">Ninguém confirmado 2/2 agora.</p>";
  html += "<p class=\"home-prog-titulo\">Confirmar na próxima (= 1/2)</p>";
  html += topo1.length ? topo1.map((ex) => {
    const f = ultimaRealizada(ex.id);
    const detalhe = f
      ? rotuloSessao(f) + ": <strong>" + esc(fmtCarga(f)) + "</strong> · " + f.reps.join("/") +
        " — repita o topo para subir na seguinte"
      : "";
    return linhaDecisaoHtml(ex, detalhe, "keep", "= 1/2", "confirmar-" + ex.id);
  }).join("") : "<p class=\"vazio decisoes-vazio\">Ninguém aguardando confirmação.</p>";
  html += "<p class=\"home-prog-titulo\">Em atenção / parados</p>";
  html += atencao.length ? atencao.slice(0, 5).map((i) => {
    const detalhe = "carga <strong>" + fmtDeltaNum(i.dCarga, 1) + "kg</strong> · reps <strong>" +
      fmtDeltaNum(i.dReps, 1) + "/sessão</strong> · 1RM <strong>" + fmtDeltaNum(i.dRMpct, 1) + "%</strong>" +
      (i.travado ? " · mesma carga nas últimas 3 sessões" : "");
    return linhaDecisaoHtml(i.ex, detalhe, "pq-aten", "Atenção", "atencao-" + i.ex.id);
  }).join("") : "<p class=\"vazio decisoes-vazio\">Nenhum exercício em atenção.</p>";
  return html + "</div>";
}
function secaoProgressoResumido(canonicos, prontos, topo1) {
  const itens = itensProgressoQuantitativo(canonicos);
  const prog = itens.filter((i) => i.classe === "progredindo");
  const aten = itens.filter((i) => i.classe === "atencao");
  const nE = itens.filter((i) => i.classe === "estavel").length;
  let html = "<h3 class=\"grupo-titulo\">Progresso</h3>" +
    "<p class=\"muted grafico-nota\">Como o volume em séries tende a ficar igual, progresso é carga e repetições — " +
    "medido pelo 1RM estimado (Epley). Últimas 3 sessões vs. 3 anteriores por exercício.</p>" +
    "<h4 class=\"grafico-subtitulo\">Progresso geral</h4><div class=\"card stats-graficos\">" +
    graficoProgressoGeral(canonicos) + "</div>" +
    "<h4 class=\"grafico-subtitulo\">Progresso por grupo</h4><div class=\"card stats-graficos\">" +
    graficoProgressoPorGrupo(canonicos) + "</div>" +
    cartaoDecisoesHtml(canonicos, prontos, topo1, itens) +
    "<h4 class=\"grafico-subtitulo\">Por exercício</h4>" +
    "<div class=\"chips-decisoes pq-resumo\" aria-label=\"Resumo do progresso quantitativo\">" +
    "<span class=\"selo pq-prog\">Progredindo · " + prog.length + "</span>" +
    "<span class=\"selo pq-est\">Estáveis · " + nE + "</span>" +
    "<span class=\"selo pq-aten\">Atenção · " + aten.length + "</span></div>";
  if (!itens.length) {
    return html + "<div class=\"card\"><p class=\"vazio\">Registre 4+ sessões com carga num exercício para ver o progresso quantitativo.</p></div>";
  }
  if (pqExpandido) {
    html += itens.map(itemProgressoHtml).join("");
    html += "<button type=\"button\" class=\"btn btn-secundario btn-ver-todos\" id=\"pq-ver-todos\" aria-expanded=\"true\">Mostrar menos</button>";
  } else {
    html += prog.slice(0, 3).map(itemProgressoHtml).join("");
    html += aten.slice(0, 3).map(itemProgressoHtml).join("");
    if (!prog.length && !aten.length) {
      html += "<div class=\"card\"><p class=\"vazio\">Tudo estável por aqui — nenhum exercício progredindo ou em atenção agora.</p></div>";
    }
    if (itens.length > prog.slice(0, 3).length + aten.slice(0, 3).length) {
      html += "<button type=\"button\" class=\"btn btn-secundario btn-ver-todos\" id=\"pq-ver-todos\" aria-expanded=\"false\">Ver todos (" + itens.length + ")</button>";
    }
  }
  return html;
}

function renderProgresso() {
  const wrap = $("#progresso-conteudo");
  const realizadas = sessoesRealizadas();
  const canonicos = exerciciosCanonicos();
  const mapa = mapaCanonico();
  const volumeTotal = realizadas.reduce((a, s) => a + volumeSessao(s), 0);
  const repsTotal = realizadas.reduce((a, s) => a + repsSessao(s), 0);
  const prontos = canonicos.filter((ex) => confirmacaoAtual(ex) === 2);
  const topo1 = canonicos.filter((ex) => confirmacaoAtual(ex) === 1);
  const semanaAtual = semanaAtualPrograma();
  $("#stats-contexto").textContent = canonicos.length + " exercícios · " + realizadas.length + " sessões · volume = séries";
  $("#stats-sub").textContent = "Semana " + semanaAtual + " do programa · Semana 1 em " + fmtData(state.programStart);

  let html = "<div class=\"kpi-faixa\">" +
    "<div class=\"card kpi\"><strong>" + realizadas.length + "</strong><span>sessões realizadas</span></div>" +
    "<div class=\"card kpi\"><strong>" + fmtVolume(volumeTotal) + "</strong><span>volume total</span></div>" +
    "<div class=\"card kpi\"><strong>" + repsTotal.toLocaleString("pt-BR") + "</strong><span>repetições totais</span></div>" +
    "<div class=\"card kpi\"><strong>" + prontos.length + "</strong><span>prontos ↑</span></div>" +
    "</div>";

  // O resumo da semana mora na Home; aqui, direto para o Progresso.
  html += secaoProgressoResumido(canonicos, prontos, topo1);

  // Gráficos compactos: volume (séries) por semana e por grupo.
  const volPorGrupo = new Map();
  for (const s of realizadas) {
    const exG = mapa.get(Number(s.exerciseId));
    if (!exG) continue;
    volPorGrupo.set(exG.groupName, (volPorGrupo.get(exG.groupName) || 0) + volumeSessao(s));
  }
  const gruposVol = Array.from(volPorGrupo.entries()).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const maxVolGrupo = gruposVol.length ? gruposVol[0][1] : 1;
  html += "<h3 class=\"grupo-titulo\">Volume</h3><div class=\"card stats-graficos\">" +
    "<h4 class=\"grafico-subtitulo\">Séries por semana</h4>" + graficoVolumeSemanas() +
    "<h4 class=\"grafico-subtitulo\">Séries por grupo</h4>" +
    (gruposVol.length ? "<div class=\"grupos-vol-grade\">" + gruposVol.map(([g, v]) =>
      "<div class=\"grupo-vol\"><div class=\"grupo-vol-topo\"><strong>" + esc(g) + "</strong><span>" + fmtVolume(v) + "</span></div>" +
      "<div class=\"meta-barra\"><div style=\"width:" + Math.round(v / maxVolGrupo * 100) + "%\"></div></div></div>").join("") + "</div>"
      : "<p class=\"vazio\">Nenhum volume registrado ainda.</p>") +
    "<p class=\"muted grafico-nota\">Somatório de séries no histórico todo.</p></div>";

  // Recordes: maior carga, maior volume (mais séries) numa sessão, mais repetições numa sessão.
  const comCarga = realizadas.filter((s) => s.loadKg != null && s.reps && s.reps.length);
  const maiorCarga = comCarga.length ? comCarga.reduce((m, s) =>
    (s.loadKg > m.loadKg || (s.loadKg === m.loadKg && repsSessao(s) > repsSessao(m))) ? s : m) : null;
  const maiorVolume = realizadas.length ? realizadas.reduce((m, s) =>
    volumeSessao(s) > volumeSessao(m) ? s : m) : null;
  const maisReps = realizadas.length ? realizadas.reduce((m, s) =>
    repsSessao(s) > repsSessao(m) ? s : m) : null;
  function cartaoRecorde(rotulo, sessao, valor) {
    if (!sessao) return "<div class=\"card recorde-card\"><span class=\"recorde-rotulo\">" + rotulo +
      "</span><strong>—</strong><span class=\"recorde-ex\">sem registro</span></div>";
    const ex = mapa.get(Number(sessao.exerciseId)) || exercicioPorId(sessao.exerciseId);
    return "<button type=\"button\" class=\"card recorde-card\" data-ir-ex=\"" + (ex ? ex.id : "") +
      "\" aria-label=\"Ver " + esc(ex ? ex.name : "") + " na aba Treino\">" +
      "<span class=\"recorde-rotulo\">" + rotulo + "</span><strong>" + valor + "</strong>" +
      "<span class=\"recorde-ex\">" + esc(ex ? ex.name : "") + "</span>" +
      "<span class=\"recorde-meta\">" + rotuloSessao(sessao) + " · " + fmtDataSessaoCurta(sessao) + "</span></button>";
  }
  html += "<h3 class=\"grupo-titulo\">Recordes</h3><div class=\"recordes-grid\">" +
    cartaoRecorde("Maior carga", maiorCarga,
      maiorCarga ? fmtKg(maiorCarga.loadKg) + (maiorCarga.perSide ? " c" : "") : "") +
    cartaoRecorde("Maior volume", maiorVolume && volumeSessao(maiorVolume) > 0 ? maiorVolume : null,
      maiorVolume ? fmtVolume(volumeSessao(maiorVolume)) : "") +
    cartaoRecorde("Mais repetições", maisReps && repsSessao(maisReps) > 0 ? maisReps : null,
      maisReps ? repsSessao(maisReps) + " reps" : "") +
    "</div>";

  // Evolução: seletor de exercício + gráfico carga × 1RM.
  const comPontos = canonicos.filter((ex) =>
    sessoesDo(ex.id).filter((s) => s.loadKg != null && s.status !== "skipped" && s.reps && s.reps.length).length >= 2);
  if (evolucaoStatsId == null || !canonicos.some((ex) => Number(ex.id) === Number(evolucaoStatsId))) {
    evolucaoStatsId = (comPontos[0] || canonicos[0] || {}).id || null;
  }
  html += "<h3 class=\"grupo-titulo\">Evolução</h3><div class=\"card\">" +
    "<label>Exercício<select id=\"evolucao-exercicio\">" +
    canonicos.map((ex) => "<option value=\"" + ex.id + "\"" +
      (Number(ex.id) === Number(evolucaoStatsId) ? " selected" : "") + ">" + esc(ex.name) + "</option>").join("") +
    "</select></label><div id=\"evolucao-conteudo\"></div></div>";

  // Todos os exercícios: fechado por padrão; abre sob demanda com busca + lista.
  html += "<h3 class=\"grupo-titulo\">Todos os exercícios</h3><div class=\"card\">" +
    "<button type=\"button\" class=\"btn btn-secundario btn-lista-exercicios\" id=\"btn-lista-exercicios\" aria-expanded=\"" +
    (listaExerciciosAberta ? "true" : "false") + "\">" +
    (listaExerciciosAberta ? "Fechar lista de exercícios" : "Abrir lista de exercícios (" + canonicos.length + ")") +
    "</button>" +
    (listaExerciciosAberta
      ? "<label>Buscar exercício<input id=\"busca-carga\" type=\"search\" placeholder=\"Nome, grupo ou dia (ex.: supino, peito, sexta)\" autocomplete=\"off\" value=\"" +
        esc(buscaCargaTxt) + "\"></label><div id=\"carga-lista\"></div>"
      : "<p class=\"muted grafico-nota\">Carga, 1RM, variação e mini-gráfico de cada exercício.</p>") +
    "</div>";

  wrap.innerHTML = html;
  wrap.querySelectorAll("[data-ir-ex]").forEach((b) =>
    b.addEventListener("click", () => irParaExercicio(Number(b.dataset.irEx))));
  ligarTooltipGrafico(wrap, "#prog-geral-tooltip");
  const btnVerTodos = wrap.querySelector("#pq-ver-todos");
  if (btnVerTodos) btnVerTodos.addEventListener("click", () => {
    pqExpandido = !pqExpandido;
    renderProgresso();
  });
  wrap.querySelectorAll("[data-periodo-grupo]").forEach((b) =>
    b.addEventListener("click", () => {
      periodoGrupoProg = b.dataset.periodoGrupo;
      renderProgresso();
    }));
  wrap.querySelectorAll("[data-decisao-ampliar]").forEach((b) =>
    b.addEventListener("click", () => {
      const chave = b.dataset.decisaoAmpliar;
      if (decisoesAmpliadas.has(chave)) decisoesAmpliadas.delete(chave); else decisoesAmpliadas.add(chave);
      renderProgresso();
    }));
  wrap.querySelectorAll("[data-pq-ampliar]").forEach((b) =>
    b.addEventListener("click", () => {
      const id = Number(b.dataset.pqAmpliar);
      if (pqAmpliados.has(id)) pqAmpliados.delete(id); else pqAmpliados.add(id);
      renderProgresso();
    }));
  const sel = wrap.querySelector("#evolucao-exercicio");
  if (sel) sel.addEventListener("change", () => {
    evolucaoStatsId = Number(sel.value);
    renderEvolucaoStats();
  });
  renderEvolucaoStats();
  const btnLista = wrap.querySelector("#btn-lista-exercicios");
  if (btnLista) btnLista.addEventListener("click", () => {
    listaExerciciosAberta = !listaExerciciosAberta;
    renderProgresso();
  });
  const buscaInput = wrap.querySelector("#busca-carga");
  if (buscaInput) buscaInput.addEventListener("input", () => {
    buscaCargaTxt = buscaInput.value;
    renderCargaLista();
  });
  if (listaExerciciosAberta) renderCargaLista();
}

// ---------- Aba Peso (formulário inline, como no app do chat) ----------
let periodoPeso = 90;
let editandoPeso = null; // id em edição no formulário inline, ou null (novo)
let mostrarTodosPesos = false;
function mediaJanelaPeso(offsetDias) {
  // Média dos registros na janela de 7 dias que termina em hoje − offsetDias.
  const fim = parseData(hojeISO()); fim.setDate(fim.getDate() - offsetDias);
  const ini = new Date(fim); ini.setDate(ini.getDate() - 6);
  const janela = pesosOrdenados().filter((w) => { const d = parseData(w.date); return d >= ini && d <= fim; });
  return janela.length ? janela.reduce((a, w) => a + w.kg, 0) / janela.length : null;
}
function media7Hoje() { return mediaJanelaPeso(0); }
function sequenciaPesos() {
  const datas = new Set(pesosOrdenados().map((w) => w.date));
  const cursor = parseData(hojeISO());
  const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  if (!datas.has(iso(cursor))) cursor.setDate(cursor.getDate() - 1);
  let n = 0;
  while (datas.has(iso(cursor))) { n++; cursor.setDate(cursor.getDate() - 1); }
  return n;
}
function irParaPeso(pesoId) {
  editandoPeso = pesoId || null;
  renderPeso();
  trocarView("peso");
  setTimeout(() => {
    const el = document.querySelector("#peso-form-card");
    if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "start" });
  }, 60);
}
function renderPeso() {
  const wrap = $("#peso-conteudo");
  if (!wrap) return;
  const ultimo = ultimoPeso();
  const streak = sequenciaPesos();
  const m7 = media7Hoje();
  const m7Anterior = mediaJanelaPeso(7);
  const m7_30 = mediaJanelaPeso(30);
  const vsSemana = m7 != null && m7Anterior != null ? m7 - m7Anterior : null;
  const vs30 = m7 != null && m7_30 != null ? m7 - m7_30 : null;
  $("#peso-contexto").textContent = ultimo
    ? "Último registro: " + fmtKg(ultimo.kg) + (m7 != null ? " · média 7 dias " + fmtKg(m7) : "")
    : "Pesagem diária";
  $("#peso-sub").textContent = ultimo
    ? "Sequência de " + streak + (streak === 1 ? " dia" : " dias") + " se pesando" +
      (m7 != null ? " · média de 7 dias " + fmtKg(m7) : "")
    : "Registre a pesagem de hoje para começar a média de 7 dias";

  // 1) Formulário inline de registro/edição.
  const editando = editandoPeso ? state.weights.find((x) => Number(x.id) === Number(editandoPeso)) : null;
  if (editandoPeso && !editando) editandoPeso = null;
  const kgForm = editando ? editando.kg : (ultimo ? ultimo.kg : "");
  const dataForm = editando ? editando.date : hojeISO();
  const obsForm = editando && editando.note ? editando.note : "";
  let html = "<div class=\"card peso-card\" id=\"peso-form-card\">" +
    "<h4 class=\"cartao-titulo\">" + (editando ? "Editar peso" : "Registrar peso") + "</h4>" +
    "<form id=\"form-peso-inline\" novalidate>" +
    "<div class=\"campo\"><span class=\"campo-rotulo\">Peso (kg)</span>" +
    "<div class=\"stepper peso-stepper\">" +
    "<button type=\"button\" class=\"step-btn\" data-peso-step=\"-0.1\" aria-label=\"Diminuir 0,1kg\">−</button>" +
    "<input id=\"pf-kg\" class=\"peso-kg-grande\" type=\"number\" inputmode=\"decimal\" step=\"0.1\" min=\"20\" max=\"400\" placeholder=\"82,4\" value=\"" + kgForm + "\" aria-label=\"Peso em kg\">" +
    "<button type=\"button\" class=\"step-btn\" data-peso-step=\"0.1\" aria-label=\"Aumentar 0,1kg\">+</button>" +
    "</div></div>" +
    "<div class=\"peso-form-linhas\">" +
    "<label>Data<input id=\"pf-data\" type=\"date\" value=\"" + dataForm + "\"></label>" +
    "<label>Observação<input id=\"pf-obs\" type=\"text\" placeholder=\"Opcional (ex.: em jejum)\" value=\"" + esc(obsForm) + "\" autocomplete=\"off\"></label>" +
    "</div>" +
    "<p id=\"pf-msg\" class=\"msg\" role=\"status\"></p>" +
    "<div class=\"acoes-linha peso-form-acoes\">" +
    "<button type=\"submit\" class=\"btn btn-primario\">" + (editando ? "Atualizar peso" : "Registrar peso") + "</button>" +
    (editando ? "<button type=\"button\" class=\"btn btn-secundario btn-mini\" id=\"pf-cancelar\">Cancelar edição</button>" : "") +
    "</div></form></div>";

  if (ultimo) {
    // 2) Indicadores: atual, média 7 dias (hoje), vs semana anterior, vs 30 dias.
    const deHoje = ultimo.date === hojeISO();
    html += "<div class=\"stats-grid peso-stats\">" +
      "<div class=\"card stat\"><strong>" + fmtKg(ultimo.kg) + "</strong><span>" +
      (deHoje ? "hoje" : "último · " + fmtData(ultimo.date)) + "</span></div>" +
      "<div class=\"card stat\"><strong>" + (m7 != null ? fmtKg(m7) : "—") + "</strong><span>média 7 dias</span></div>" +
      "<div class=\"card stat\"><strong>" + (vsSemana != null ? fmtVariacao(vsSemana) : "—") + "</strong><span>vs. semana anterior</span></div>" +
      "<div class=\"card stat\"><strong>" + (vs30 != null ? fmtVariacao(vs30) : "—") + "</strong><span>vs. 30 dias atrás</span></div>" +
      "</div>";
    // 3) Tendência.
    html += "<h3 class=\"grupo-titulo\">Tendência</h3><div class=\"card peso-card\">" +
      "<div class=\"cfg-segmentos periodo-peso\" role=\"group\" aria-label=\"Período do gráfico\">" +
      [[30, "30d"], [90, "90d"], [365, "1 ano"], [0, "Tudo"]].map(([p, rot]) =>
        "<button type=\"button\" class=\"cfg-seg" + (periodoPeso === p ? " ativa" : "") +
        "\" data-periodo-peso=\"" + p + "\">" + rot + "</button>").join("") + "</div>" +
      graficoPeso(periodoPeso) + "</div>";
    // 3b) Médias e variação por semana do calendário.
    html += "<h3 class=\"grupo-titulo\">Médias semanais</h3><div class=\"card peso-card\">" +
      graficoMediasSemanaisPeso() + "</div>";
    html += "<h3 class=\"grupo-titulo\">Variação semanal</h3><div class=\"card peso-card\">" +
      graficoVariacaoSemanalPeso() + "</div>";
  }

  // 4) Meta, medida pela média de 7 dias.
  html += "<h3 class=\"grupo-titulo\">Meta</h3><div class=\"card peso-card\">";
  if (ultimo && state.weightGoalKg) {
    const referencia = m7 != null ? m7 : ultimo.kg;
    const primeiro = pesosOrdenados()[0].kg;
    const total = primeiro - state.weightGoalKg;
    const feito = primeiro - referencia;
    const pct = total !== 0 ? Math.max(0, Math.min(100, Math.round(feito / total * 100))) : 0;
    const falta = Math.abs(referencia - state.weightGoalKg);
    const atingida = falta < 0.05 ||
      (primeiro > state.weightGoalKg && referencia <= state.weightGoalKg) ||
      (primeiro < state.weightGoalKg && referencia >= state.weightGoalKg);
    html += "<p class=\"sugestao\">Meta: <strong>" + fmtKg(state.weightGoalKg) + "</strong> · " +
      (atingida ? "meta atingida ✓" : "faltam " + fmtKg(falta)) +
      " (" + pct + "%) · pela média de 7 dias (" + fmtKg(referencia) + ")</p>" +
      "<div class=\"meta-barra\"><div style=\"width:" + pct + "%\"></div></div>";
  }
  html += "<label>Meta de peso (kg, opcional)<span class=\"meta-linha meta-linha-peso\">" +
    "<input id=\"meta-peso\" type=\"number\" inputmode=\"decimal\" step=\"0.1\" min=\"20\" max=\"400\" placeholder=\"Ex.: 80\" value=\"" +
    (state.weightGoalKg || "") + "\" aria-label=\"Meta de peso em kg\">" +
    "<button type=\"button\" class=\"btn btn-primario btn-mini\" id=\"btn-meta-peso\">Salvar</button>" +
    "<button type=\"button\" class=\"btn btn-secundario btn-mini\" id=\"btn-limpar-meta\"" +
    (state.weightGoalKg ? "" : " disabled") + ">Limpar</button></span></label>" +
    "</div>";

  // 5) Histórico com variação, lápis e lixeira (31 + Mostrar todas).
  const pesos = pesosOrdenados().slice().reverse();
  if (pesos.length) {
    const ordenados = pesosOrdenados();
    const deltaDe = new Map();
    ordenados.forEach((w, i) => {
      deltaDe.set(Number(w.id), i > 0 ? w.kg - ordenados[i - 1].kg : null);
    });
    const visiveis = mostrarTodosPesos ? pesos : pesos.slice(0, 31);
    html += "<h3 class=\"grupo-titulo\">Histórico de pesagens</h3><div class=\"card peso-card peso-historico\">";
    for (const w of visiveis) {
      const delta = deltaDe.get(Number(w.id));
      html += "<div class=\"hist-item\"><div><strong>" + fmtKg(w.kg) + "</strong> <span class=\"muted\">" + fmtData(w.date) + "</span>" +
        (delta != null ? " <span class=\"" + (delta > 0 ? "delta-pos" : delta < 0 ? "delta-neg" : "muted") + "\">" + fmtVariacao(delta) + "</span>" : "") +
        (w.note ? "<span class=\"obs\">" + esc(w.note) + "</span>" : "") +
        "</div><span class=\"hist-peso-acoes\">" +
        "<button type=\"button\" class=\"btn-lapis\" data-peso-editar=\"" + w.id + "\" aria-label=\"Editar peso de " + fmtData(w.date) + "\">" + ICONE_LAPIS + "</button>" +
        "<button type=\"button\" class=\"btn-lapis btn-lixeira\" data-peso-apagar=\"" + w.id + "\" aria-label=\"Apagar peso de " + fmtData(w.date) + "\">" + ICONE_LIXEIRA + "</button>" +
        "</span></div>";
    }
    if (pesos.length > 31) {
      html += "<div class=\"acoes-linha\"><button type=\"button\" class=\"btn btn-secundario\" id=\"btn-mostrar-pesos\">" +
        (mostrarTodosPesos ? "Mostrar menos" : "Mostrar todas (" + pesos.length + ")") + "</button></div>";
    }
    html += "</div>";
  }
  wrap.innerHTML = html;
  ligarTooltipGrafico(wrap, "#peso-tooltip");

  const form = wrap.querySelector("#form-peso-inline");
  wrap.querySelectorAll("[data-peso-step]").forEach((b) =>
    b.addEventListener("click", () => {
      const campo = wrap.querySelector("#pf-kg");
      const atual = Number(String(campo.value).replace(",", ".")) || (ultimoPeso() ? ultimoPeso().kg : 0);
      campo.value = Math.max(0, Math.round((atual + Number(b.dataset.pesoStep)) * 10) / 10);
    }));
  const btnCancelar = wrap.querySelector("#pf-cancelar");
  if (btnCancelar) btnCancelar.addEventListener("click", () => { editandoPeso = null; renderPeso(); });
  if (form) form.addEventListener("submit", (e) => {
    e.preventDefault();
    const kg = Number(String(wrap.querySelector("#pf-kg").value).replace(",", "."));
    const data = wrap.querySelector("#pf-data").value || hojeISO();
    const obs = wrap.querySelector("#pf-obs").value.trim();
    const msg = wrap.querySelector("#pf-msg");
    if (!(kg >= 20 && kg <= 400)) { msg.textContent = "Informe um peso válido em kg (20 a 400)."; return; }
    if (!dataValidaISO(data)) { msg.textContent = "Informe uma data válida."; return; }
    const kgOk = Math.round(kg * 10) / 10;
    if (editandoPeso) {
      const alvo = state.weights.find((x) => Number(x.id) === Number(editandoPeso));
      if (!alvo) { editandoPeso = null; renderPeso(); return; }
      // Um registro por dia: se a nova data já tem outro registro, ele é absorvido.
      const colisao = state.weights.find((x) => x.date === data && Number(x.id) !== Number(alvo.id));
      alvo.date = data; alvo.kg = kgOk;
      alvo.note = obs || (colisao && colisao.note ? colisao.note : (alvo.note || null));
      if (colisao) state.weights = state.weights.filter((x) => Number(x.id) !== Number(colisao.id));
      editandoPeso = null;
    } else {
      const mesmoDia = state.weights.find((x) => x.date === data);
      if (mesmoDia) {
        mesmoDia.kg = kgOk;
        if (obs) mesmoDia.note = obs;
      } else {
        const novoId = state.weights.length ? Math.max(...state.weights.map((x) => Number(x.id) || 0)) + 1 : 1;
        state.weights.push({ id: novoId, date: data, kg: kgOk, note: obs || null });
      }
    }
    if (!saveState()) { msg.textContent = "Não consegui salvar neste aparelho."; return; }
    render();
    mostrarToast("Peso salvo ✓");
  });
  wrap.querySelectorAll("[data-periodo-peso]").forEach((b) =>
    b.addEventListener("click", () => { periodoPeso = Number(b.dataset.periodoPeso); renderPeso(); }));
  wrap.querySelectorAll("[data-peso-editar]").forEach((b) =>
    b.addEventListener("click", () => irParaPeso(Number(b.dataset.pesoEditar))));
  wrap.querySelectorAll("[data-peso-apagar]").forEach((b) =>
    b.addEventListener("click", () => {
      const id = Number(b.dataset.pesoApagar);
      const w = state.weights.find((x) => Number(x.id) === id);
      if (!w) return;
      if (!confirm("Apagar o peso de " + fmtData(w.date) + " (" + fmtKg(w.kg) + ")?")) return;
      state.weights = state.weights.filter((x) => Number(x.id) !== id);
      if (Number(editandoPeso) === id) editandoPeso = null;
      saveState();
      render();
    }));
  const btnMostrar = wrap.querySelector("#btn-mostrar-pesos");
  if (btnMostrar) btnMostrar.addEventListener("click", () => {
    mostrarTodosPesos = !mostrarTodosPesos;
    renderPeso();
  });
  const btnMeta = wrap.querySelector("#btn-meta-peso");
  if (btnMeta) btnMeta.addEventListener("click", () => {
    const v = Number(String(wrap.querySelector("#meta-peso").value).replace(",", "."));
    state.weightGoalKg = v > 0 ? Math.round(v * 10) / 10 : null;
    saveState();
    renderPeso();
  });
  const btnLimparMeta = wrap.querySelector("#btn-limpar-meta");
  if (btnLimparMeta) btnLimparMeta.addEventListener("click", () => {
    state.weightGoalKg = null;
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
  // Data e número S são automáticos (hoje / próximo S do dia); ao editar,
  // a sessão mantém a data e o S originais. Aqui é só informação.
  $("#form-sessao-info").textContent = diaInfo(ex.dayKey).curto + " S" + numero +
    " · " + (sessao ? fmtDataSessaoCurta(sessao) : "hoje");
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
  $("#f-repetir-salvar").hidden = !ultimaBaseForm || !!sessao;
  porLadoSelecionado = base ? !!base.perSide : ex.perSide;
  pcSelecionado = base ? !!base.bodyweight : false;
  pintarToggles();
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
}
// "Salvar igual à última": restaura carga/reps da última sessão (sem o
// aumento automático do 2/2) e salva na hora.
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

  // Data e S automáticos: sessão nova entra com a data de hoje e o próximo S
  // do dia; editando, a sessão mantém a data e o S originais.
  const sessaoOriginal = editando.sessionId
    ? state.sessions.find((x) => Number(x.id) === Number(editando.sessionId)) : null;
  const dados = {
    exerciseId: ex.id,
    loadKg: carga,
    perSide: porLadoSelecionado,
    bodyweight: pc,
    reps,
    decision: decisao,
    status: naoRealizado ? "skipped" : (reps.length ? "done" : "partial"),
    date: sessaoOriginal ? (sessaoOriginal.date || null) : hojeISO(),
    note: $("#f-obs").value.trim() || null
  };

  if (sessaoOriginal) {
    Object.assign(sessaoOriginal, dados);
  } else {
    const novoId = state.sessions.length ? Math.max(...state.sessions.map((s) => Number(s.id) || 0)) + 1 : 1;
    state.sessions.push(Object.assign(
      { id: novoId, sessionNumber: proximoNumero(ex.id), rawText: null }, dados));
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

// Peso corporal: formulário inline na aba Peso (ver renderPeso).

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

// ---------- Importar pesos (colar texto ou arquivo .csv/.txt/.json) ----------
// Prévia automática ao colar/escolher arquivo. Um registro por dia: importar
// substitui o peso do dia (mantém a observação antiga se a importação não
// trouxer uma nova).
let pesosImportacao = null; // {registros:[{date,kg,note}], duplicadas, erros:[{linha,motivo}]}
function normalizarDataImportacao(txt) {
  const m = String(txt || "").match(/(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (!m) return null;
  if (m[1]) return m[1] + "-" + m[2].padStart(2, "0") + "-" + m[3].padStart(2, "0");
  return m[6] + "-" + m[5].padStart(2, "0") + "-" + m[4].padStart(2, "0");
}
function analisarPesosTexto(texto) {
  const porData = new Map();
  const erros = [];
  let duplicadas = 0;
  const registrar = (iso, kg, note, linha) => {
    if (!iso) { erros.push({ linha, motivo: "data não encontrada" }); return; }
    if (!dataValidaISO(iso)) { erros.push({ linha, motivo: "data inválida" }); return; }
    if (kg == null || isNaN(kg)) { erros.push({ linha, motivo: "peso não encontrado" }); return; }
    if (!(kg >= 20 && kg <= 400)) { erros.push({ linha, motivo: "peso fora da faixa (20–400 kg)" }); return; }
    if (porData.has(iso)) duplicadas++;
    porData.set(iso, { date: iso, kg: Math.round(kg * 10) / 10, note: note || null });
  };
  const bruto = String(texto || "").trim();
  if (bruto.startsWith("[") || bruto.startsWith("{")) {
    let obj = null;
    try { obj = JSON.parse(bruto); } catch (e) { erros.push({ linha: 1, motivo: "JSON inválido" }); }
    if (obj != null) {
      const itens = Array.isArray(obj) ? obj : (obj.weights || obj.pesos || null);
      if (!Array.isArray(itens)) {
        erros.push({ linha: 1, motivo: "JSON sem lista de pesos (weights)" });
      } else {
        itens.forEach((item, i) => {
          if (!item || typeof item !== "object") { erros.push({ linha: i + 1, motivo: "registro inválido" }); return; }
          const iso = normalizarDataImportacao(item.date || item.data || item.dia || "");
          const kgRaw = item.kg != null ? item.kg : (item.peso != null ? item.peso : item.weight);
          const kg = kgRaw == null ? NaN : Number(String(kgRaw).replace(",", "."));
          const note = item.note || item.obs || item.observacao || null;
          registrar(iso, kg, note ? String(note) : null, i + 1);
        });
      }
    }
  } else {
    String(texto || "").split(/\r?\n/).forEach((linhaBruta, idx) => {
      const linha = linhaBruta.trim();
      if (!linha) return;
      const n = idx + 1;
      const partes = linha.split(/[;\t]/).map((p) => p.trim()).filter((p) => p !== "");
      if (partes.length >= 2) {
        const iso = normalizarDataImportacao(partes[0]);
        const mPeso = partes[1].match(/\d+(?:[.,]\d+)?/);
        const kg = mPeso ? Number(mPeso[0].replace(",", ".")) : NaN;
        const note = partes.slice(2).join("; ") || null;
        if (!iso && idx === 0 && /data|peso|kg/i.test(linha)) return; // cabeçalho
        registrar(iso, kg, note, n);
        return;
      }
      const iso = normalizarDataImportacao(linha);
      if (!iso && idx === 0 && /data|peso|kg/i.test(linha)) return; // cabeçalho
      if (!iso) { erros.push({ linha: n, motivo: "data não encontrada" }); return; }
      const resto = linha.replace(/(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/, " ");
      const mPeso = resto.match(/\d+(?:[.,]\d+)?/);
      const kg = mPeso ? Number(mPeso[0].replace(",", ".")) : NaN;
      let note = null;
      if (mPeso) {
        const depois = resto.slice(resto.indexOf(mPeso[0]) + mPeso[0].length)
          .replace(/^[\s,;:\-–—]+/, "").trim();
        if (depois) note = depois;
      }
      registrar(iso, kg, note, n);
    });
  }
  const registros = Array.from(porData.values()).sort((a, b) => (a.date < b.date ? -1 : 1));
  return { registros, duplicadas, erros };
}
function pintarPreviaPesos() {
  const el = $("#pesos-previa");
  if (!el) return;
  if (!pesosImportacao) { el.innerHTML = ""; return; }
  const { registros, duplicadas, erros } = pesosImportacao;
  const errosHtml = erros.length
    ? "<p class=\"msg msg-erro\">Erros em " + erros.length + (erros.length === 1 ? " linha" : " linhas") + ":</p><ul class=\"import-erros\">" +
      erros.slice(0, 5).map((e) => "<li>Linha " + e.linha + ": " + esc(e.motivo) + "</li>").join("") +
      (erros.length > 5 ? "<li>… e mais " + (erros.length - 5) + ".</li>" : "") + "</ul>"
    : "";
  if (!registros.length) {
    el.innerHTML = "<p class=\"msg msg-erro\">Nenhum registro válido encontrado. Use uma linha por dia: data e peso (ex.: 02/11/2026 82,4).</p>" + errosHtml;
    return;
  }
  const existentes = new Set(state.weights.map((w) => w.date));
  const substituem = registros.filter((r) => existentes.has(r.date)).length;
  const periodo = fmtData(registros[0].date) + " a " + fmtData(registros[registros.length - 1].date);
  const amostra = registros.slice(0, 5)
    .map((r) => "<div class=\"hist-item\"><div><strong>" + fmtKg(r.kg) + "</strong> <span class=\"muted\">" + fmtData(r.date) + "</span>" +
      (r.note ? "<span class=\"obs\">" + esc(r.note) + "</span>" : "") + "</div></div>")
    .join("");
  el.innerHTML = "<p class=\"ultima\"><strong>" + registros.length + " registros</strong> · " + periodo + "</p>" +
    "<p class=\"sugestao\">" + (registros.length - substituem) + " novos · " + substituem + " substituem o peso do mesmo dia" +
    (duplicadas ? " · " + duplicadas + " datas repetidas no texto (vale a última)" : "") + "</p>" +
    errosHtml + amostra +
    (registros.length > 5 ? "<p class=\"sugestao\">… e mais " + (registros.length - 5) + ".</p>" : "") +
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
    if (existente) {
      existente.kg = r.kg;
      if (r.note) existente.note = r.note; // sem observação nova, mantém a antiga
      substituidos++;
    } else {
      state.weights.push({ id: proximoId++, date: r.date, kg: r.kg, note: r.note || null });
      novos++;
    }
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
$("#pesos-texto").addEventListener("input", () => {
  pesosImportacao = analisarPesosTexto($("#pesos-texto").value);
  pintarPreviaPesos();
});
// ---------- Exportar pesos (CSV "data;peso;observacao") ----------
function textoExportacaoPesos() {
  const linhas = ["data;peso;observacao"];
  for (const w of pesosOrdenados()) {
    const kg = String(Math.round(w.kg * 10) / 10).replace(".", ",");
    const obs = String(w.note || "").replace(/[;\r\n]+/g, " ").trim();
    linhas.push(w.date + ";" + kg + ";" + obs);
  }
  return linhas.join("\n");
}
function baixarTextoArquivo(texto, nome, tipo) {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
  const a = document.createElement("a");
  a.href = url; a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
$("#btn-pesos-exportar").addEventListener("click", async () => {
  const msg = $("#pesos-export-msg");
  if (!state.weights.length) { msg.textContent = "Nenhum peso registrado para exportar."; return; }
  const texto = textoExportacaoPesos();
  const nome = "pesos-" + hojeISO() + ".csv";
  const arquivo = new File([texto], nome, { type: "text/csv" });
  if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo], title: "Pesos do Treino" }); return; }
    catch (e) { if (e && e.name === "AbortError") return; }
  }
  baixarTextoArquivo(texto, nome, "text/csv;charset=utf-8");
  msg.textContent = "Pesos exportados: " + state.weights.length + " registros (" + nome + ").";
});
$("#btn-pesos-copiar").addEventListener("click", async () => {
  const msg = $("#pesos-export-msg");
  if (!state.weights.length) { msg.textContent = "Nenhum peso registrado para copiar."; return; }
  const texto = textoExportacaoPesos();
  try {
    await navigator.clipboard.writeText(texto);
    msg.textContent = "Pesos copiados: " + state.weights.length + " registros em CSV.";
    mostrarToast("Pesos copiados ✓");
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = texto; document.body.appendChild(ta); ta.select();
    try {
      document.execCommand("copy");
      msg.textContent = "Pesos copiados: " + state.weights.length + " registros em CSV.";
      mostrarToast("Pesos copiados ✓");
    } catch (err) { msg.textContent = "Não consegui copiar neste aparelho."; }
    ta.remove();
  }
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
  const msg = $("#copiar-msg") || $("#dados-msg");
  try {
    await navigator.clipboard.writeText(historicoTexto());
    if (msg) msg.textContent = "Histórico copiado em texto, no formato do bloco de notas.";
    mostrarToast("Histórico copiado ✓");
  } catch (e) {
    if (msg) msg.textContent = "Não consegui copiar automaticamente neste navegador.";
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
