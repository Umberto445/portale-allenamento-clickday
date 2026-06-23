const api = {
  async login(username, password) {
    return request("/api/login", { method: "POST", body: { username, password } });
  },
  async getRound(username) {
    return request("/api/round?username=" + encodeURIComponent(username));
  },
  async saveAttempt(payload) {
    return request("/api/attempts", { method: "POST", body: payload });
  },
  async getAttempts() {
    return request("/api/attempts");
  },
  async resetAttempts() {
    return request("/api/attempts", { method: "DELETE" });
  },
};

async function request(path, options) {
  const settings = options || {};
  const response = await fetch(path, {
    method: settings.method || "GET",
    headers: { "Content-Type": "application/json" },
    body: settings.body ? JSON.stringify(settings.body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Errore richiesta");
  return data;
}

function select(id, label, options, answer) {
  return { id, type: "select", label, options, answer };
}

function checkbox(id, label, options, answer) {
  return { id, type: "checkbox", label, options, answer };
}

const singleQuiz = {
  id: "allenamento-prova-unica-ripetibile",
  slot: 1,
  title: "Prova unica",
  description: "Una domanda singola, ripetibile quante volte vuoi.",
  questions: [
    select("q1", "Selezionare il risultato di novantanove meno sei.", ["90", "92", "93", "96", "99"], "93"),
    checkbox("q2", "Dichiarazione di presa visione delle regole tecniche.", ["Dichiarazione di presa visione delle regole tecniche"], ["Dichiarazione di presa visione delle regole tecniche"]),
    checkbox("q3", "Non sono un robot.", ["Non sono un robot"], ["Non sono un robot"]),
  ],
};

const adminParticipants = [
  { username: "michele.antonelli", name: "Michele Antonelli" },
  { username: "umberto.verdari", name: "Umberto Verdari" },
  { username: "nicola.rossi", name: "Nicola Rossi" },
  { username: "davide.tiraboschi", name: "Davide Tiraboschi" },
  { username: "emanuele.canteri", name: "Emanuele Canteri" },
  { username: "giuseppe.defrancesco", name: "Giuseppe de Francesco" },
  { username: "lorenzo.giannotti", name: "Lorenzo Giannotti" },
  { username: "lorenzo1", name: "Lorenzo 1" },
  { username: "elia.bonetti", name: "Elia Bonetti" },
  { username: "riccardo.giannelli", name: "Riccardo Giannelli" },
  { username: "angel.toninelli", name: "Angel Toninelli" },
  { username: "pietro.dalla", name: "Pietro Dalla" },
  { username: "pietro.pioli", name: "Pietro Pioli" },
  { username: "raffaele.marotta", name: "Raffaele Marotta" },
];

const views = {
  login: document.querySelector("#loginView"),
  dashboard: document.querySelector("#dashboardView"),
  reload: document.querySelector("#reloadView"),
  quiz: document.querySelector("#quizView"),
  review: document.querySelector("#reviewView"),
  admin: document.querySelector("#adminView"),
};

const pageTitle = document.querySelector("#pageTitle");
const loginForm = document.querySelector("#loginForm");
const loginError = document.querySelector("#loginError");
const logoutButton = document.querySelector("#logoutButton");
const welcomeTitle = document.querySelector("#welcomeTitle");
const userStats = document.querySelector("#userStats");
const roundInfo = document.querySelector("#roundInfo");
const quizCards = document.querySelector("#quizCards");
const reloadQuizTitle = document.querySelector("#reloadQuizTitle");
const reloadGateButton = document.querySelector("#reloadGateButton");
const exitReloadButton = document.querySelector("#exitReloadButton");
const quizTitle = document.querySelector("#quizTitle");
const quizForm = document.querySelector("#quizForm");
const submitQuizButton = document.querySelector("#submitQuizButton");
const backToDashboardButton = document.querySelector("#backToDashboardButton");
const exitQuizButton = document.querySelector("#exitQuizButton");
const reviewList = document.querySelector("#reviewList");
const reviewAccept = document.querySelector("#reviewAccept");
const sendReviewButton = document.querySelector("#sendReviewButton");
const modifyReviewButton = document.querySelector("#modifyReviewButton");
const exitReviewButton = document.querySelector("#exitReviewButton");
const adminSummary = document.querySelector("#adminSummary");
const clickerButtons = document.querySelector("#clickerButtons");
const selectedClickerSummary = document.querySelector("#selectedClickerSummary");
const attemptTable = document.querySelector("#attemptTable");
const attemptTableTitle = document.querySelector("#attemptTableTitle");
const resetStatsButton = document.querySelector("#resetStatsButton");
const modal = document.querySelector("#modal");
const modalText = document.querySelector("#modalText");
const closeModalButton = document.querySelector("#closeModalButton");
const reviewButton = document.querySelector("#reviewButton");

let currentUser = null;
let currentRound = null;
let currentQuiz = singleQuiz;
let currentAnswers = {};
let allAttempts = [];
let quizStartedAt = null;
let selectedAdminUser = "all";
let lastResult = null;
let isSendingAttempt = false;

function showView(name) {
  Object.entries(views).forEach(function(entry) {
    const viewName = entry[0];
    const element = entry[1];
    element.classList.toggle("hidden", viewName !== name);
  });
  logoutButton.classList.toggle("hidden", !currentUser);
}

function setTitle(title) {
  pageTitle.textContent = title;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatDuration(seconds) {
  const total = Number(seconds) || 0;
  const minutes = Math.floor(total / 60);
  const remainingSeconds = total % 60;
  return String(minutes).padStart(2, "0") + ":" + String(remainingSeconds).padStart(2, "0");
}

function averageDuration(attempts) {
  if (!attempts.length) return "00:00";
  const total = attempts.reduce(function(sum, attempt) {
    return sum + (Number(attempt.durationSeconds) || 0);
  }, 0);
  return formatDuration(Math.round(total / attempts.length));
}

function isTrainingAttempt(attempt) {
  return attempt.quizId === singleQuiz.id;
}

async function loadAttempts() {
  allAttempts = (await api.getAttempts()).filter(isTrainingAttempt);
}

function userAttempts(username) {
  const key = String(username || "").toLowerCase();
  return allAttempts.filter(function(attempt) {
    return String(attempt.username || "").toLowerCase() === key;
  });
}

function buildRoundQuizzes() {
  return [singleQuiz];
}

async function renderDashboard() {
  currentRound = await api.getRound(currentUser.username);
  await loadAttempts();
  setTitle("Convalida e invio della prova");
  welcomeTitle.textContent = "Benvenuto, " + currentUser.name;

  const attempts = userAttempts(currentUser.username);
  userStats.textContent = attempts.length + " tentativi registrati";

  roundInfo.innerHTML = "" +
    "<div>" +
      "<strong>Prova generale</strong>" +
      "<span>Quiz unico ripetibile. Ogni invio viene registrato nel pannello amministratore.</span>" +
    "</div>" +
    "<div class=\"round-meta\">" +
      "<span>Domande: 1 + 2 spunte</span>" +
      "<span>Ripetibile senza limiti</span>" +
    "</div>";

  quizCards.innerHTML = "";
  const card = document.createElement("article");
  card.className = "quiz-card session-card";
  card.innerHTML = "" +
    "<span class=\"status-pill\">Ripetibile</span>" +
    "<h3>" + escapeHtml(singleQuiz.title) + "</h3>" +
    "<p>" + escapeHtml(singleQuiz.description) + "</p>" +
    "<p class=\"small-muted\">" + attempts.length + " tentativi gia inviati da questo utente.</p>" +
    "<button class=\"primary-button\" type=\"button\">Avvia prova</button>";
  card.querySelector("button").addEventListener("click", selectQuizForReload);
  quizCards.append(card);
  showView("dashboard");
}

function selectQuizForReload() {
  currentQuiz = singleQuiz;
  currentAnswers = {};
  quizStartedAt = null;
  reloadQuizTitle.textContent = "Prova unica selezionata";
  setTitle("Convalida e invio della prova");
  showView("reload");
}

function openSelectedQuiz() {
  currentAnswers = {};
  quizStartedAt = Date.now();
  quizTitle.textContent = "Inserimento Dati";
  setTitle("Convalida e invio della prova");
  renderQuizForm();
  updateSubmitState();
  showView("quiz");
}

function renderQuizForm() {
  quizForm.innerHTML = "";
  currentQuiz.questions.forEach(function(question) {
    const block = document.createElement("fieldset");
    block.className = "question-block";
    block.dataset.questionId = question.id;
    block.innerHTML = "<legend>* " + escapeHtml(question.label) + "</legend>";

    if (question.type === "select") {
      const selectElement = document.createElement("select");
      selectElement.name = question.id;
      selectElement.innerHTML = "<option value=\"\">- seleziona opzione -</option>" + question.options.map(function(option) {
        return "<option value=\"" + escapeHtml(option) + "\">" + escapeHtml(option) + "</option>";
      }).join("");
      block.append(selectElement);
    }

    if (question.type === "checkbox") {
      const list = document.createElement("div");
      list.className = "option-list";
      question.options.forEach(function(option) {
        const label = document.createElement("label");
        label.innerHTML = "<input type=\"checkbox\" name=\"" + escapeHtml(question.id) + "\" value=\"" + escapeHtml(option) + "\" /> " + escapeHtml(option);
        list.append(label);
      });
      block.append(list);
    }

    const error = document.createElement("p");
    error.className = "field-error hidden";
    error.textContent = "Campo obbligatorio";
    block.append(error);
    quizForm.append(block);
  });
}

function handleAnswerChange(event) {
  const target = event.target;
  if (!target.name) return;

  if (target.type === "checkbox") {
    currentAnswers[target.name] = Array.from(quizForm.querySelectorAll("input[name=\"" + target.name + "\"]:checked")).map(function(item) {
      return item.value;
    });
  } else {
    currentAnswers[target.name] = target.value;
  }

  const block = quizForm.querySelector("[data-question-id=\"" + target.name + "\"]");
  if (block) {
    block.classList.remove("has-error");
    const bad = block.querySelector(".field-result.bad");
    if (bad) bad.remove();
    const error = block.querySelector(".field-error");
    if (error) error.classList.add("hidden");
  }
  updateSubmitState();
}

function isFilled(question) {
  const value = currentAnswers[question.id];
  if (question.type === "checkbox") return Array.isArray(value) && value.length > 0;
  return String(value || "").trim().length > 0;
}

function updateSubmitState() {
  const ready = currentQuiz.questions.every(isFilled);
  submitQuizButton.disabled = !ready;
  submitQuizButton.classList.toggle("disabled", !ready);
}

function normalize(value) {
  return String(value || "").trim();
}

function isAnswerCorrect(question) {
  const value = currentAnswers[question.id];
  if (question.type === "checkbox") {
    const selected = Array.isArray(value) ? value.slice().sort() : [];
    const expected = question.answer.slice().sort();
    return selected.length === expected.length && selected.every(function(item, index) {
      return item === expected[index];
    });
  }
  return normalize(value) === normalize(question.answer);
}

function showValidationErrors() {
  let ok = true;
  currentQuiz.questions.forEach(function(question) {
    const filled = isFilled(question);
    const block = quizForm.querySelector("[data-question-id=\"" + question.id + "\"]");
    if (block) {
      block.classList.toggle("has-error", !filled);
      const error = block.querySelector(".field-error");
      if (error) error.classList.toggle("hidden", filled);
    }
    if (!filled) ok = false;
  });
  return ok;
}

function renderReview() {
  reviewAccept.checked = false;
  sendReviewButton.disabled = true;
  sendReviewButton.classList.add("disabled");

  reviewList.innerHTML = currentQuiz.questions.map(function(question) {
    const value = currentAnswers[question.id];
    const renderedValue = Array.isArray(value) ? value.join(", ") : value;
    return "<div class=\"review-row\"><strong>" + escapeHtml(question.label) + "</strong><span>" + escapeHtml(renderedValue) + "</span></div>";
  }).join("");

  setTitle("Convalida e invio della prova");
  showView("review");
}

function goToReview() {
  if (!showValidationErrors()) {
    const firstError = quizForm.querySelector(".has-error");
    if (firstError) firstError.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  renderReview();
}

async function sendAttempt() {
  if (!reviewAccept.checked || isSendingAttempt) return;
  isSendingAttempt = true;
  sendReviewButton.disabled = true;
  sendReviewButton.classList.add("disabled");

  const scoreQuestions = currentQuiz.questions.filter(function(question) {
    return question.type !== "checkbox";
  });
  const correct = scoreQuestions.filter(isAnswerCorrect).length;
  const total = scoreQuestions.length;
  const durationSeconds = quizStartedAt ? Math.max(1, Math.round((Date.now() - quizStartedAt) / 1000)) : 0;
  const percent = total ? Math.round((correct / total) * 100) : 100;

  try {
    await api.saveAttempt({
      username: currentUser.username,
      userName: currentUser.name,
      roundId: currentRound ? currentRound.id : undefined,
      quizSlot: currentQuiz.slot,
      quizId: currentQuiz.id,
      quizTitle: currentQuiz.title,
      correct,
      total,
      score: percent,
      durationSeconds,
    });

    lastResult = { correct, total, durationSeconds };
    modalText.textContent = "Hai completato la prova: " + correct + " risposte corrette su " + total + " in " + formatDuration(durationSeconds) + ". Il tentativo e stato registrato nel pannello amministratore.";
    modal.classList.remove("hidden");
  } finally {
    isSendingAttempt = false;
  }
}

function renderAttemptRows(attempts) {
  if (!attempts.length) {
    attemptTable.innerHTML = "<tr><td colspan=\"6\">Nessun tentativo registrato.</td></tr>";
    return;
  }

  attemptTable.innerHTML = attempts.map(function(attempt) {
    const score = attempt.correct + "/" + attempt.total + " (" + attempt.score + "%)";
    const date = new Date(attempt.createdAt).toLocaleString("it-IT");
    return "" +
      "<tr>" +
        "<td>" + escapeHtml(attempt.userName || attempt.username) + "</td>" +
        "<td>" + escapeHtml(attempt.roundNumber || "-") + "</td>" +
        "<td>" + escapeHtml(attempt.quizTitle || "Prova unica") + "</td>" +
        "<td>" + escapeHtml(score) + "</td>" +
        "<td>" + escapeHtml(formatDuration(attempt.durationSeconds)) + "</td>" +
        "<td>" + escapeHtml(date) + "</td>" +
      "</tr>";
  }).join("");
}

async function renderAdmin() {
  await loadAttempts();
  setTitle("Pannello amministratore");

  const activeUsers = new Set(allAttempts.map(function(attempt) { return attempt.username; }));
  adminSummary.innerHTML = "" +
    "<article><strong>" + allAttempts.length + "</strong><span>Tentativi totali</span></article>" +
    "<article><strong>" + activeUsers.size + "</strong><span>Utenti attivi</span></article>" +
    "<article><strong>1</strong><span>Quiz ripetibile</span></article>" +
    "<article><strong>" + averageDuration(allAttempts) + "</strong><span>Tempo medio</span></article>";

  renderClickerButtons();
  renderAdminTable();
  showView("admin");
}

function renderClickerButtons() {
  clickerButtons.innerHTML = "";
  const buttons = [{ username: "all", name: "Tutti" }].concat(adminParticipants);
  buttons.forEach(function(user) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "clicker-button" + (selectedAdminUser === user.username ? " active" : "");
    const count = user.username === "all" ? allAttempts.length : userAttempts(user.username).length;
    button.innerHTML = "<strong>" + escapeHtml(user.name) + "</strong><span>" + count + " tentativi</span>";
    button.addEventListener("click", function() {
      selectedAdminUser = user.username;
      renderClickerButtons();
      renderAdminTable();
    });
    clickerButtons.append(button);
  });
}

function renderAdminTable() {
  const attempts = selectedAdminUser === "all" ? allAttempts : userAttempts(selectedAdminUser);
  if (selectedAdminUser === "all") {
    selectedClickerSummary.textContent = "Tutti i cliccatori: " + attempts.length + " tentativi registrati.";
    attemptTableTitle.textContent = "Registro prove generale";
  } else {
    const selected = adminParticipants.find(function(user) { return user.username === selectedAdminUser; });
    selectedClickerSummary.textContent = (selected ? selected.name : selectedAdminUser) + ": " + attempts.length + " tentativi registrati.";
    attemptTableTitle.textContent = "Registro prove - " + (selected ? selected.name : selectedAdminUser);
  }
  renderAttemptRows(attempts);
}

loginForm.addEventListener("submit", async function(event) {
  event.preventDefault();
  loginError.classList.add("hidden");
  const username = document.querySelector("#username").value.trim();
  const password = document.querySelector("#password").value;

  try {
    const data = await api.login(username, password);
    currentUser = data.user;
    if (currentUser.role === "admin") {
      selectedAdminUser = "all";
      await renderAdmin();
    } else {
      await renderDashboard();
    }
  } catch (error) {
    loginError.textContent = error.message || "Credenziali non valide.";
    loginError.classList.remove("hidden");
  }
});

logoutButton.addEventListener("click", function() {
  currentUser = null;
  currentRound = null;
  currentQuiz = singleQuiz;
  currentAnswers = {};
  setTitle("Convalida e invio della prova");
  showView("login");
});

reloadGateButton.addEventListener("click", openSelectedQuiz);
exitReloadButton.addEventListener("click", renderDashboard);
backToDashboardButton.addEventListener("click", renderDashboard);
exitQuizButton.addEventListener("click", renderDashboard);
submitQuizButton.addEventListener("click", goToReview);
quizForm.addEventListener("input", handleAnswerChange);
quizForm.addEventListener("change", handleAnswerChange);

reviewAccept.addEventListener("change", function() {
  sendReviewButton.disabled = !reviewAccept.checked;
  sendReviewButton.classList.toggle("disabled", !reviewAccept.checked);
});

modifyReviewButton.addEventListener("click", function() {
  showView("quiz");
});
exitReviewButton.addEventListener("click", renderDashboard);
sendReviewButton.addEventListener("click", sendAttempt);

closeModalButton.addEventListener("click", async function() {
  modal.classList.add("hidden");
  await renderDashboard();
});

reviewButton.addEventListener("click", function() {
  modal.classList.add("hidden");
  showView("review");
});

resetStatsButton.addEventListener("click", async function() {
  if (!confirm("Vuoi azzerare lo storico dei tentativi?")) return;
  await api.resetAttempts();
  selectedAdminUser = "all";
  await renderAdmin();
});

showView("login");
