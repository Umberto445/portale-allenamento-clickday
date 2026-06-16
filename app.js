const api = {
  async login(username, password) {
    return request("/api/login", { method: "POST", body: { username, password } });
  },
  async getRound(username) {
    return request(`/api/round?username=${encodeURIComponent(username)}`);
  },
  async restartRound(username) {
    return request("/api/round/restart", { method: "POST", body: { username } });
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

async function request(path, options = {}) {
  const response = await fetch(path, {
    method: options.method || "GET",
    headers: { "Content-Type": "application/json" },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Errore richiesta");
  return data;
}

function radio(id, label, options, answer) {
  return { id, type: "radio", label, options, answer };
}

function checkbox(id, label, options, answer) {
  return { id, type: "checkbox", label, options, answer };
}

function select(id, label, options, answer) {
  return { id, type: "select", label, options, answer };
}

function text(id, label, answer) {
  return { id, type: "text", label, answer };
}

function exactText(id, label, answer) {
  return { id, type: "text", label, answer, caseSensitive: true };
}

function hashSeed(value) {
  let hash = 2166136261;
  for (const character of String(value)) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createRng(seed) {
  let state = hashSeed(seed) || 1;
  return () => {
    state = Math.imul(state ^ (state >>> 15), 1 | state);
    state ^= state + Math.imul(state ^ (state >>> 7), 61 | state);
    return ((state ^ (state >>> 14)) >>> 0) / 4294967296;
  };
}

function numberBetween(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

function shuffle(rng, items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(rng() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

function optionSet(rng, answer, distractors) {
  const options = [answer];
  distractors.forEach((item) => {
    if (!options.includes(item)) options.push(item);
  });
  return shuffle(rng, options.slice(0, 4));
}

function letters(rng, length) {
  const alphabet = "ABCDEFGHLMNPQRSTUVZ";
  return Array.from({ length }, () => alphabet[numberBetween(rng, 0, alphabet.length - 1)]).join("");
}

const questionFactories = [
  (ctx, id) => {
    const number = numberBetween(ctx.rng, 1200, 9876);
    const code = `AX-${letters(ctx.rng, 2)}-${number}`;
    const answer = String(number).slice(-3);
    return text(id, `Scrivi le ultime tre cifre della stringa ${code}.`, answer);
  },
  (ctx, id) => {
    const number = numberBetween(ctx.rng, 10, 99);
    return exactText(id, `Scrivi solo le lettere maiuscole e minuscole della stringa Aa${number}Bb, ignorando i numeri: AaBb.`, "AaBb");
  },
  (ctx, id) => {
    const block = numberBetween(ctx.rng, 41, 89);
    return text(id, `Scrivi il blocco centrale della stringa VERDE-${block}-SOLE.`, String(block));
  },
  (ctx, id) => {
    const sample = pick(ctx.rng, ["abCDeF", "mNoPqR", "tuVWxY"]);
    const answer = sample.replace(/[^A-Z]/g, "");
    return exactText(id, `Copia solo le lettere maiuscole della stringa ${sample}: ${answer}.`, answer);
  },
  (ctx, id) => {
    const sample = pick(ctx.rng, ["QrSTu", "ABcDe", "ZxYwV"]);
    const answer = sample.replace(/[^a-z]/g, "");
    return exactText(id, `Copia solo le lettere minuscole della stringa ${sample}: ${answer}.`, answer);
  },
  (ctx, id) => {
    const number = numberBetween(ctx.rng, 10, 80);
    const answer = `Codice-${number}-OK`;
    return select(id, `Selezionare l'opzione identica a ${answer}, rispettando maiuscole e minuscole.`, optionSet(ctx.rng, answer, [`codice-${number}-ok`, `CODICE-${number}-OK`, `Codice_${number}_OK`]), answer);
  },
  (ctx, id) => {
    const first = numberBetween(ctx.rng, 3, 9);
    const second = numberBetween(ctx.rng, 4, 12);
    const answer = String(first + second);
    return radio(id, `Quanto fa ${first}+${second}?`, optionSet(ctx.rng, answer, [String(first + second + 1), String(first + second - 1), `${first}${second}`]), answer);
  },
  (ctx, id) => {
    const first = numberBetween(ctx.rng, 2, 6);
    const second = numberBetween(ctx.rng, 3, 7);
    const product = first * second;
    return radio(id, `Quanto fa ${first}x${second}?`, optionSet(ctx.rng, String(product), [String(first + second), String(product + first), String(product + first + second)]), String(product));
  },
  (ctx, id) => {
    const start = numberBetween(ctx.rng, 8, 14);
    const plus = numberBetween(ctx.rng, 2, 4);
    const answer = `${String(start + plus).padStart(2, "0")}:00`;
    return select(id, `Se ora sono le ${String(start).padStart(2, "0")}:00, tra ${plus} ore che ore saranno?`, optionSet(ctx.rng, answer, [`${String(start + plus - 1).padStart(2, "0")}:00`, `${String(start + plus + 1).padStart(2, "0")}:00`, `${String(plus).padStart(2, "0")}:00`]), answer);
  },
  (ctx, id) => {
    const color = pick(ctx.rng, ["bianco", "nero", "grigio", "marrone"]);
    return radio(id, `Nel promemoria ${letters(ctx.rng, 2)}, di che colore era il cavallo ${color} di Napoleone?`, ["nero", "bianco", "marrone", "grigio"], color);
  },
  (ctx, id) => {
    const color = pick(ctx.rng, ["blu", "verde", "rosso", "giallo"]);
    return radio(id, `Nella frase “il colore corretto e ${color}”, quale colore devi selezionare?`, optionSet(ctx.rng, color, ["blu", "verde", "rosso", "giallo"]), color);
  },
  (ctx, id) => {
    const value = numberBetween(ctx.rng, 7000, 9999);
    return text(id, `Scrivi solo cio che viene dopo i due punti: RIF:${value}.`, String(value));
  },
  (ctx, id) => {
    const value = `TICKET${numberBetween(ctx.rng, 10, 99)}`;
    return text(id, `Scrivi solo cio che viene prima dello slash nella stringa ${value}/ARCHIVIO.`, value);
  },
  (ctx, id) => {
    const value = `ZZ${numberBetween(ctx.rng, 10, 90)}9`;
    return text(id, `Scrivi il codice senza il prefisso TMP- nella stringa TMP-${value}.`, value);
  },
  (ctx, id) => {
    const symbols = shuffle(ctx.rng, ["@", "#", "!", "€", "/", "+"]).slice(0, 2);
    const sequence = `A${symbols[0]}B${symbols[1]}C`;
    return checkbox(id, `Seleziona solo i simboli presenti nella sequenza ${sequence}.`, shuffle(ctx.rng, [...symbols, "?", "_"]), symbols);
  },
  (ctx, id) => {
    const word = pick(ctx.rng, ["AIUTO", "AEREO", "UFFICIO", "ORARIO"]);
    const answer = [...new Set(word.split("").filter((letter) => "AEIOU".includes(letter)))];
    return checkbox(id, `Seleziona le vocali presenti nella parola ${word}.`, ["A", "E", "I", "O", "U"], answer);
  },
  (ctx, id) => {
    const word = pick(ctx.rng, ["PaLeRMo", "MiLaNo", "RoMaNord", "DaToX"]);
    const answer = String((word.match(/[A-Z]/g) || []).length);
    return radio(id, `Quante lettere maiuscole ci sono in ${word}? La risposta e ${answer}.`, optionSet(ctx.rng, answer, [String(Number(answer) - 1), String(Number(answer) + 1), String(word.length)]), answer);
  },
  (ctx, id) => {
    const number = `00${numberBetween(ctx.rng, 2, 8)}${numberBetween(ctx.rng, 1, 9)}`;
    const answer = number.replace(/0/g, "").slice(-1);
    return radio(id, `Nel numero ${number}, qual e l'ultimo numero diverso da zero?`, ["0", answer, number.slice(-2), number[2]], answer);
  },
  (ctx, id) => {
    const number = numberBetween(ctx.rng, 10, 99);
    return exactText(id, `Copia esattamente il blocco indicato dopo i due punti nella stringa A${number}Z9K: ${number}Z9.`, `${number}Z9`);
  },
  (ctx, id) => {
    const answer = pick(ctx.rng, ["accesso", "portale", "invio", "dati"]);
    const options = optionSet(ctx.rng, answer, [answer.toUpperCase(), answer[0].toUpperCase() + answer.slice(1), "DaTi"]);
    return radio(id, `Quale parola e scritta tutta minuscola tra queste: ${options.join(", ")}?`, options, answer);
  },
  (ctx, id) => {
    const lettersList = ["A", "B", "C", "D", "E"];
    const targetIndex = numberBetween(ctx.rng, 0, lettersList.length - 1);
    const target = lettersList[targetIndex];
    const answer = String(targetIndex + 1);
    return radio(id, `Se A=1, B=2, C=3, D=4 ed E=5, quale numero corrisponde a ${target}?`, optionSet(ctx.rng, answer, ["1", "2", "3", "4", "5"]), answer);
  },
  (ctx, id) => {
    const code = `AB-${numberBetween(ctx.rng, 10, 99)}-xy`;
    return exactText(id, `Copia il testo tra parentesi quadre: [${code}].`, code);
  },
  (ctx, id) => {
    const year = numberBetween(ctx.rng, 2027, 2042);
    return radio(id, `Quale anno compare nella data 14/06/${year}?`, optionSet(ctx.rng, String(year), [String(year - 1), String(year + 1), "14"]), String(year));
  },
  (ctx, id) => {
    const day = String(numberBetween(ctx.rng, 1, 24)).padStart(2, "0");
    const nextDay = String(Number(day) + 1).padStart(2, "0");
    return radio(id, `Quale giorno compare nella data ${day}/11/2026?`, [day, "mese 11", "2026", nextDay], day);
  },
  (ctx, id) => {
    const token = `NonSelezionareQuestoToken${numberBetween(ctx.rng, 10, 99)}`;
    return select(id, `Selezionare la voce che dice ESATTAMENTE “${token}” senza spazi.`, [`Non Selezionare Questo Token ${token.slice(-2)}`, token, token.toLowerCase(), token.replace("Non", "")], token);
  },
  (ctx, id) => {
    const first = numberBetween(ctx.rng, 1, 8);
    const second = numberBetween(ctx.rng, 2, 9);
    const sum = first + second;
    return radio(id, `Se lo stanziamento indica ${first}0${second}.000, la somma delle cifre diverse da zero e ${first}+${second}=${sum}.`, optionSet(ctx.rng, String(sum), [String(first), String(second), `${first}${second}`]), String(sum));
  },
  (ctx, id) => {
    const key = `F${numberBetween(ctx.rng, 1, 8)}`;
    return exactText(id, `Nel comando ${letters(ctx.rng, 2)}-${numberBetween(ctx.rng, 10, 99)}, scrivi il tasto indicato: ${key}.`, key);
  },
  (ctx, id) => {
    const answer = pick(ctx.rng, ["conferma", "annulla", "salva", "esci"]);
    return radio(id, `Nel messaggio ${letters(ctx.rng, 2)}: “La parola da scegliere e ${answer}”, quale parola devi selezionare?`, optionSet(ctx.rng, answer, ["conferma", "annulla", "salva", "esci"]), answer);
  },
  (ctx, id) => {
    const words = [
      ["OPERAZIONE", "IONE"],
      ["DOCUMENTO", "ENTO"],
      ["PORTALE", "TALE"],
      ["SESSIONE", "IONE"],
    ];
    const [word, answer] = pick(ctx.rng, words);
    return text(id, `Riga ${numberBetween(ctx.rng, 10, 99)}: scrivi le ultime quattro lettere della parola ${word}: ${answer}.`, answer);
  },
  (ctx, id) => {
    const values = { dieci: "10", undici: "11", dodici: "12", tredici: "13", quindici: "15" };
    const label = pick(ctx.rng, Object.keys(values));
    return select(id, `Selezionare il numero scritto in lettere: ${label}.`, optionSet(ctx.rng, values[label], Object.values(values)), values[label]);
  },
  (ctx, id) => {
    const answer = pick(ctx.rng, ["AVANTI", "INVIA", "RICARICA", "MODIFICA"]);
    return radio(id, `Se il pulsante corretto e ${answer}, quale scegli?`, optionSet(ctx.rng, answer, ["ESCI", "AVANTI", "INDIETRO", "RESET", "INVIA", "RICARICA", "MODIFICA"]), answer);
  },
  (ctx, id) => {
    const first = numberBetween(ctx.rng, 1, 9);
    const second = numberBetween(ctx.rng, 10, 99);
    return text(id, `Scrivi solo i numeri della stringa A${first}B${second}C.`, `${first}${second}`);
  },
  (ctx, id) => {
    const first = pick(ctx.rng, ["SALVA", "DATI", "INVIO"]);
    const second = pick(ctx.rng, ["PORTALE", "BANDO", "UTENTE"]);
    return checkbox(id, `Seleziona solo le parole scritte in maiuscolo: ${first}, esci, ${second}, prova.`, [first, "esci", second, "prova"], [first, second]);
  },
  (ctx, id) => radio(id, "Qual e l'ultima parola della frase “inizio centro fine”?", ["inizio", "centro", "fine", "frase"], "fine"),
  (ctx, id) => {
    const number = numberBetween(ctx.rng, 10, 80);
    return select(id, `Selezionare il codice senza spazi: Q R ${number}.`, [`QR${number}`, `Q R ${number}`, `Q-R-${number}`, `RQ${number}`], `QR${number}`);
  },
  (ctx, id) => exactText(id, "Copia solo la parte dopo il trattino finale in AA-24-Fine: Fine.", "Fine"),
  (ctx, id) => radio(id, "Se 3+9=12, quale numero selezioni?", ["9", "12", "39", "6"], "12"),
  (ctx, id) => {
    const word = pick(ctx.rng, ["Roma", "Luna", "Dati", "Gara"]);
    return select(id, `Selezionare la parola con la prima lettera maiuscola e le altre minuscole: ${word}.`, [word.toUpperCase(), word.toLowerCase(), word, `${word[0]}${word.slice(1).toUpperCase()}`], word);
  },
  (ctx, id) => {
    const code = numberBetween(ctx.rng, 6000, 6999);
    return text(id, `Scrivi le ultime due cifre del codice cliente CLI-${code}.`, String(code).slice(-2));
  },
  (ctx, id) => {
    const answer = String(numberBetween(ctx.rng, 0, 9));
    return radio(id, `Se la domanda dice di selezionare il numero ${answer}, cosa selezioni?`, optionSet(ctx.rng, answer, ["0", "1", "10", "00", "7", "9"]), answer);
  },
  (ctx, id) => {
    const acronym = pick(ctx.rng, ["ITA", "F24", "PEC", "CUP"]);
    return exactText(id, `Scrivi solo la sigla in maiuscolo nella frase “codice ${acronym} valido”: ${acronym}.`, acronym);
  },
  (ctx, id) => {
    const symbols = shuffle(ctx.rng, ["/", "@", "#", "_", "+", "-"]).slice(0, 2);
    const code = `X${symbols[0]}7${symbols[1]}Y`;
    return checkbox(id, `Seleziona i caratteri che compaiono nella stringa ${code}.`, shuffle(ctx.rng, [...symbols, "?", "§"]), symbols);
  },
  (ctx, id) => {
    const hour = String(numberBetween(ctx.rng, 9, 18)).padStart(2, "0");
    const answer = `ore ${hour}:00`;
    return select(id, `Selezionare il valore identico a “${answer}”.`, [answer, `Ore ${hour}:00`, `ore ${Number(hour)}:00`, `${hour} ore`], answer);
  },
];

const creativeQuestionGroups = [
  [
    (ctx, id) => {
      const code = `PR-${letters(ctx.rng, 2)}-${numberBetween(ctx.rng, 100, 999)}`;
      return exactText(id, `Copia esattamente il codice tra parentesi: (${code}).`, code);
    },
    (ctx, id) => {
      const value = `INVIO-${numberBetween(ctx.rng, 40, 99)}-OK`;
      return text(id, `Scrivi solo la parte finale dopo l'ultimo trattino nella stringa ${value}.`, "OK");
    },
    (ctx, id) => {
      const word = pick(ctx.rng, ["lampada", "registro", "modifica", "conferma"]);
      return exactText(id, `Scrivi esattamente la parola tra virgolette: “${word}”.`, word);
    },
    (ctx, id) => {
      const value = `${letters(ctx.rng, 2)}${numberBetween(ctx.rng, 10, 99)}${letters(ctx.rng, 2)}`;
      const answer = value.replace(/[0-9]/g, "");
      return exactText(id, `Scrivi solo le lettere della stringa ${value}, senza numeri: ${answer}.`, answer);
    },
  ],
  [
    (ctx, id) => {
      const first = numberBetween(ctx.rng, 4, 12);
      const second = numberBetween(ctx.rng, 5, 15);
      const answer = String(first + second);
      return radio(id, `Se ${first}+${second}=${answer}, quale numero devi selezionare?`, optionSet(ctx.rng, answer, [String(first + second + 1), String(first + second - 2), `${first}${second}`]), answer);
    },
    (ctx, id) => {
      const start = numberBetween(ctx.rng, 14, 22);
      const minus = numberBetween(ctx.rng, 2, 5);
      const answer = String(start - minus);
      return select(id, `Se ${start}-${minus}=${answer}, seleziona il risultato corretto.`, optionSet(ctx.rng, answer, [String(start + minus), String(start - minus + 1), String(minus)]), answer);
    },
    (ctx, id) => {
      const hour = numberBetween(ctx.rng, 8, 15);
      const add = numberBetween(ctx.rng, 1, 4);
      const answer = `${String(hour + add).padStart(2, "0")}:30`;
      return select(id, `Se ora sono le ${String(hour).padStart(2, "0")}:30, tra ${add} ore saranno le ${answer}.`, optionSet(ctx.rng, answer, [`${String(hour + add - 1).padStart(2, "0")}:30`, `${String(hour + add + 1).padStart(2, "0")}:30`, `${String(add).padStart(2, "0")}:30`]), answer);
    },
    (ctx, id) => {
      const first = numberBetween(ctx.rng, 2, 7);
      const second = numberBetween(ctx.rng, 2, 7);
      const answer = String(first * second);
      return radio(id, `Il testo dice che ${first}x${second}=${answer}. Quale valore scegli?`, optionSet(ctx.rng, answer, [String(first + second), String(first * second + 1), String(first * second + first)]), answer);
    },
  ],
  [
    (ctx, id) => radio(id, "La frase dice: seleziona la parola NO. Quale parola devi selezionare?", ["SI", "NO", "FORSE", "OK"], "NO"),
    (ctx, id) => {
      const avoid = pick(ctx.rng, ["rosso", "blu", "nero"]);
      const answer = pick(ctx.rng, ["verde", "giallo", "bianco"].filter((item) => item !== avoid));
      return radio(id, `Non selezionare ${avoid}: seleziona ${answer}. Quale colore scegli?`, optionSet(ctx.rng, answer, [avoid, "rosso", "verde", "blu", "nero", "giallo", "bianco"]), answer);
    },
    (ctx, id) => {
      const color = pick(ctx.rng, ["bianco", "nero", "marrone", "grigio"]);
      return radio(id, `Nel controllo ${letters(ctx.rng, 1)}${numberBetween(ctx.rng, 10, 99)}, di che colore era il cavallo ${color} di Napoleone?`, ["nero", "bianco", "marrone", "grigio"], color);
    },
    (ctx, id) => {
      const answer = pick(ctx.rng, ["seconda", "terza", "quarta"]);
      return radio(id, `La risposta corretta e scritta qui: ${answer}.`, ["prima", "seconda", "terza", "quarta"].filter((item, index, list) => list.indexOf(item) === index), answer);
    },
  ],
  [
    (ctx, id) => {
      const answer = pick(ctx.rng, ["D", "E", "F"]);
      const sequences = { D: "A B C _", E: "B C D _", F: "C D E _" };
      return radio(id, `Completa la sequenza ${sequences[answer]}.`, optionSet(ctx.rng, answer, ["A", "B", "C", "G"]), answer);
    },
    (ctx, id) => {
      const start = numberBetween(ctx.rng, 2, 8);
      const answer = String(start + 6);
      return radio(id, `Completa la sequenza ${start}, ${start + 2}, ${start + 4}, __.`, optionSet(ctx.rng, answer, [String(start + 5), String(start + 8), String(start + 4)]), answer);
    },
    (ctx, id) => {
      const word = pick(ctx.rng, ["PORTALE", "SESSIONE", "DOMANDA"]);
      const answer = `${word[0]}${word[word.length - 1]}`;
      return exactText(id, `Scrivi prima e ultima lettera della parola ${word}: ${answer}.`, answer);
    },
    (ctx, id) => {
      const value = `A-${numberBetween(ctx.rng, 10, 99)}-B-${numberBetween(ctx.rng, 10, 99)}`;
      const parts = value.split("-");
      return text(id, `Scrivi il terzo elemento della sequenza ${value}.`, parts[2]);
    },
  ],
  [
    (ctx, id) => {
      const symbol = pick(ctx.rng, ["@", "#", "+", "-"]);
      const distractors = ["@", "#", "+", "-", "§"].filter((item) => item !== symbol).slice(0, 3);
      return radio(id, `Selezionare il simbolo indicato tra parentesi: (${symbol}).`, optionSet(ctx.rng, symbol, distractors), symbol);
    },
    (ctx, id) => {
      const symbols = shuffle(ctx.rng, ["/", "@", "#", "_", "+", "-"]).slice(0, 2);
      const code = `Q${symbols[0]}7${symbols[1]}K`;
      return checkbox(id, `Seleziona solo i caratteri che compaiono nella stringa ${code}.`, shuffle(ctx.rng, [...symbols, "?", "§"]), symbols);
    },
    (ctx, id) => {
      const key = pick(ctx.rng, ["TAB", "INVIO", "F5", "ESC"]);
      return exactText(id, `Nella domanda ${letters(ctx.rng, 2)}-${numberBetween(ctx.rng, 10, 99)}, scrivi il tasto indicato: ${key}.`, key);
    },
    (ctx, id) => {
      const field = pick(ctx.rng, ["telefono", "email", "codice", "importo"]);
      return select(id, `Nel campo ${field} ${numberBetween(ctx.rng, 1, 9)}, selezionare il simbolo usato per indicare un campo obbligatorio: *`, ["#", "*", "@", "+"], "*");
    },
  ],
  [
    (ctx, id) => select(id, "Per entrare nel quiz dopo la schermata di attesa, quale pulsante va cliccato?", ["ESCI", "RICARICA", "ANNULLA", "SALVA"], "RICARICA"),
    (ctx, id) => radio(id, "Per confermare il riepilogo, quale pulsante e indicato dal portale?", ["MODIFICA", "INVIA", "ESCI", "INDIETRO"], "INVIA"),
    (ctx, id) => {
      const code = numberBetween(ctx.rng, 10, 99);
      return select(id, `Se devi correggere i dati dal riepilogo ${code}, quale pulsante scegli?`, ["INVIA", "MODIFICA", "RICARICA", "PROVA"], "MODIFICA");
    },
    (ctx, id) => radio(id, "La domanda dice di spuntare Non sono un robot. Quale casella selezioni?", ["Non sono un robot", "Sono un robot", "Newsletter", "Esci"], "Non sono un robot"),
  ],
  [
    (ctx, id) => {
      const evens = shuffle(ctx.rng, ["2", "4", "8", "12"]).slice(0, 2);
      const odds = shuffle(ctx.rng, ["5", "7", "11", "15"]).slice(0, 2);
      return checkbox(id, `Seleziona solo i numeri pari tra ${[...evens, ...odds].join(", ")}.`, shuffle(ctx.rng, [...evens, ...odds]), evens);
    },
    (ctx, id) => {
      const uppers = shuffle(ctx.rng, ["DATI", "INVIO", "SALVA", "BANDO"]).slice(0, 2);
      const mixed = shuffle(ctx.rng, ["porta", "Quiz", "Esci", "campo"]).slice(0, 2);
      return checkbox(id, `Seleziona solo le parole scritte tutte in maiuscolo tra ${[...uppers, ...mixed].join(", ")}.`, shuffle(ctx.rng, [...uppers, ...mixed]), uppers);
    },
    (ctx, id) => checkbox(id, "Seleziona le due parole che contengono la lettera R.", ["Riga", "Tavolo", "Portale", "Sole"], ["Riga", "Portale"]),
    (ctx, id) => checkbox(id, "Seleziona solo le opzioni che terminano con 7.", ["A17", "B18", "C27", "D30"], ["A17", "C27"]),
  ],
  [
    (ctx, id) => {
      const code = `AZ-${numberBetween(ctx.rng, 200, 999)}-${letters(ctx.rng, 2)}`;
      return exactText(id, `Informazione aziendale di esercizio: codice pratica ${code}. Copialo esattamente.`, code);
    },
    (ctx, id) => {
      const answer = pick(ctx.rng, ["Ufficio Gare", "Amministrazione", "Segreteria"]);
      return select(id, `Informazione aziendale di esercizio: referente indicato = ${answer}.`, optionSet(ctx.rng, answer, ["Magazzino", "Reception", "Assistenza", "Tecnico"]), answer);
    },
    (ctx, id) => {
      const answer = pick(ctx.rng, ["Amministrazione", "Tecnico", "Vendite", "Logistica"]);
      return radio(id, `Informazione aziendale di esercizio: reparto indicato = ${answer}.`, optionSet(ctx.rng, answer, ["Tecnico", "Amministrazione", "Vendite", "Logistica"]), answer);
    },
    (ctx, id) => {
      const value = `CLI-${numberBetween(ctx.rng, 5000, 8999)}`;
      return text(id, `Informazione aziendale di esercizio: scrivi solo le quattro cifre del codice cliente ${value}.`, value.replace("CLI-", ""));
    },
  ],
  [
    (ctx, id) => {
      const answer = pick(ctx.rng, ["RICARICA", "INVIA", "MODIFICA"]);
      return radio(id, `Nel testo “Mario apre il portale e clicca ${answer}”, quale parola e scritta in maiuscolo?`, optionSet(ctx.rng, answer, ["Mario", "portale", "clicca", "apre"]), answer);
    },
    (ctx, id) => {
      const answer = pick(ctx.rng, ["invia", "salva", "esce"]);
      return select(id, `Nel testo “prima controlla, poi ${answer}”, quale parola viene dopo “poi”?`, optionSet(ctx.rng, answer, ["prima", "controlla", "poi", "dati"]), answer);
    },
    (ctx, id) => text(id, "Nel testo “codice: ZETA”, scrivi la parola dopo i due punti.", "ZETA"),
    (ctx, id) => radio(id, "Nel testo “uno due tre”, qual e la seconda parola?", ["uno", "due", "tre", "testo"], "due"),
  ],
  [
    (ctx, id) => {
      const value = `${pick(ctx.rng, ["Roma", "Milano", "Torino", "Verona"])}${numberBetween(ctx.rng, 2026, 2031)}`;
      return exactText(id, `Scrivi il valore rispettando maiuscole e minuscole: ${value}.`, value);
    },
    (ctx, id) => {
      const hour = String(numberBetween(ctx.rng, 9, 18)).padStart(2, "0");
      const answer = `ore ${hour}:00`;
      return select(id, `Selezionare la voce identica a “${answer}”.`, [answer, `Ore ${hour}:00`, `ore ${Number(hour)}:00`, `${hour} ore`], answer);
    },
    (ctx, id) => {
      const value = `Q R ${numberBetween(ctx.rng, 10, 99)}`;
      return select(id, `Selezionare il codice senza spazi: ${value}.`, [value.replaceAll(" ", ""), value, value.replaceAll(" ", "-"), value.split(" ").reverse().join("")], value.replaceAll(" ", ""));
    },
    (ctx, id) => exactText(id, "Scrivi solo la parola finale della stringa CLICK-DAY-Fine: Fine.", "Fine"),
  ],
];

const automaticQuestionFactories = [
  ...questionFactories,
  ...creativeQuestionGroups.flat(),
];

function buildRoundQuizzes(round) {
  const rng = createRng(`${round.id}-${round.seed}-${round.number}`);
  const factories = shuffle(rng, automaticQuestionFactories).slice(0, 30);

  return [1, 2, 3].map((slot) => {
    const questions = factories
      .slice((slot - 1) * 10, slot * 10)
      .map((factory, index) => {
        const id = `s${round.number}-q${slot}-${index + 1}`;
        const question = factory({ rng, slot, round }, id);
        return {
          ...question,
          label: `Pratica S${round.number}-${slot}-${index + 1}: ${question.label}`,
        };
      });

    return {
      id: `session-${round.number}-quiz-${slot}`,
      slot,
      title: `Quiz ${slot}`,
      description: `Sessione ${round.number}: domande nuove generate automaticamente.`,
      questions,
    };
  });
}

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
let currentAttempts = [];
let currentQuizzes = [];
let currentQuiz = null;
let currentAnswers = {};
let currentWrongQuestions = [];
let quizStartedAt = null;
let selectedAdminUser = "all";

function showView(name) {
  Object.values(views).forEach((view) => view.classList.add("hidden"));
  views[name].classList.remove("hidden");
  logoutButton.classList.toggle("hidden", !currentUser);
}

function setTitle(text) {
  pageTitle.textContent = text;
}

function normalize(value) {
  return String(value ?? "").trim().toLowerCase();
}

function answerIsCorrect(question, value) {
  if (Array.isArray(question.answer)) {
    const selected = Array.isArray(value) ? value.map(String).sort() : [];
    const expected = question.answer.map(String).sort();
    return selected.length === expected.length && selected.every((item, index) => item === expected[index]);
  }
  if (question.type === "radio" || question.type === "select") {
    return String(value ?? "") === String(question.answer);
  }
  if (question.caseSensitive) {
    return String(value ?? "").trim() === String(question.answer).trim();
  }
  return normalize(value) === normalize(question.answer);
}

function answerIsFilled(question, value) {
  if (question.type === "checkbox") return Array.isArray(value) && value.length > 0;
  return normalize(value) !== "";
}

function formatDuration(seconds) {
  const safeSeconds = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

async function loadSessionData() {
  currentAttempts = await api.getAttempts();
  if (currentUser?.role === "admin") {
    currentRound = null;
    currentQuizzes = [];
    return;
  }

  currentRound = await api.getRound(currentUser.username);
  currentQuizzes = buildRoundQuizzes(currentRound);
}

function currentRoundAttempts(username = currentUser?.username) {
  if (!currentRound) return currentAttempts.filter((attempt) => attempt.username === username);
  return currentAttempts.filter((attempt) => attempt.username === username && attempt.roundId === currentRound.id);
}

function completedSlots(username = currentUser?.username) {
  return new Set(currentRoundAttempts(username).map((attempt) => Number(attempt.quizSlot)));
}

async function renderDashboard() {
  await loadSessionData();
  setTitle("Prova generale");
  welcomeTitle.textContent = `Benvenuto, ${currentUser.name}`;

  const completed = completedSlots();
  const completedCount = completed.size;
  const allDone = completedCount >= 3;
  userStats.textContent = `Sessione ${currentRound.number}: ${completedCount}/3 prove completate`;
  roundInfo.innerHTML = `
    <div>
      <strong>Sessione ${currentRound.number}</strong>
      <span>${allDone ? "Hai completato le 3 prove. Puoi generarne altre tre nuove." : "Completa Quiz 1, Quiz 2 e Quiz 3."}</span>
    </div>
  `;

  quizCards.innerHTML = "";
  currentQuizzes.forEach((quiz) => {
    const done = completed.has(quiz.slot);
    const card = document.createElement("article");
    card.className = "quiz-card session-card";
    card.innerHTML = `
      <span class="status-pill ${done ? "done" : ""}">${done ? "Completato" : "Da fare"}</span>
      <h3>${quiz.title}</h3>
      <p>${quiz.description}</p>
      <button class="primary-button ${done ? "disabled" : ""}" type="button" ${done ? "disabled" : ""}>
        ${done ? "Gia inviato" : `Avvia ${quiz.title.toLowerCase()}`}
      </button>
    `;
    card.querySelector("button").addEventListener("click", () => selectQuizForReload(quiz.slot));
    quizCards.append(card);
  });

  if (allDone) {
    const block = document.createElement("article");
    block.className = "panel blocked-panel";
    block.innerHTML = `
      <h3>Sessione completata</h3>
      <p>Hai gia fatto le 3 prove disponibili. I tempi sono salvati nel pannello amministratore.</p>
      <button class="primary-button" type="button">Genera nuova sessione</button>
    `;
    block.querySelector("button").addEventListener("click", restartUserSession);
    quizCards.append(block);
  }

  showView("dashboard");
}

async function restartUserSession() {
  try {
    await api.restartRound(currentUser.username);
    currentQuiz = null;
    currentAnswers = {};
    currentWrongQuestions = [];
    await renderDashboard();
  } catch (error) {
    modalText.textContent = error.message;
    modal.classList.remove("hidden");
  }
}

function selectQuizForReload(slot) {
  const completed = completedSlots();
  if (completed.has(slot)) return;
  currentQuiz = currentQuizzes.find((quiz) => quiz.slot === slot);
  currentAnswers = {};
  currentWrongQuestions = [];
  quizStartedAt = null;
  reloadQuizTitle.textContent = `${currentQuiz.title} selezionato`;
  setTitle("Convalida e invio della prova");
  showView("reload");
}

function openSelectedQuiz() {
  if (!currentQuiz) {
    renderDashboard();
    return;
  }
  currentAnswers = {};
  currentWrongQuestions = [];
  quizStartedAt = Date.now();
  quizTitle.textContent = currentQuiz.title;
  setTitle("Inserimento dati");
  renderQuizForm();
  showView("quiz");
}

function renderQuizForm() {
  quizForm.innerHTML = "";
  currentQuiz.questions.forEach((question) => {
    const block = document.createElement("fieldset");
    block.className = "question-block";
    block.dataset.questionId = question.id;
    if (currentWrongQuestions.includes(question.id)) block.classList.add("has-error");

    if (question.type === "radio" || question.type === "checkbox") {
      const legend = document.createElement("legend");
      legend.textContent = `* ${question.label}`;
      block.append(legend);

      const grid = document.createElement("div");
      grid.className = question.type === "radio" ? "radio-grid" : "checkbox-grid";
      question.options.forEach((option) => {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = question.type;
        input.name = question.id;
        input.value = option;
        if (question.type === "checkbox") {
          input.checked = (currentAnswers[question.id] ?? []).includes(option);
        } else {
          input.checked = currentAnswers[question.id] === option;
        }
        label.append(input, document.createTextNode(option));
        grid.append(label);
      });
      block.append(grid);
    }

    if (question.type === "select") {
      const label = document.createElement("label");
      label.className = "question-label";
      label.setAttribute("for", question.id);
      label.textContent = `* ${question.label}`;
      const selectEl = document.createElement("select");
      selectEl.id = question.id;
      selectEl.name = question.id;
      selectEl.innerHTML = `<option value="">- seleziona opzione -</option>`;
      question.options.forEach((option) => {
        const item = document.createElement("option");
        item.value = option;
        item.textContent = option;
        selectEl.append(item);
      });
      selectEl.value = currentAnswers[question.id] ?? "";
      block.append(label, selectEl);
    }

    if (question.type === "text") {
      const label = document.createElement("label");
      label.className = "question-label";
      label.setAttribute("for", question.id);
      label.textContent = `* ${question.label}`;
      const input = document.createElement("input");
      input.id = question.id;
      input.name = question.id;
      input.type = "text";
      input.autocomplete = "off";
      input.value = currentAnswers[question.id] ?? "";
      block.append(label, input);
    }

    const error = document.createElement("div");
    error.className = "field-error hidden";
    error.textContent = "Campo obbligatorio";
    block.append(error);

    if (currentWrongQuestions.includes(question.id)) {
      const wrong = document.createElement("div");
      wrong.className = "field-result bad";
      wrong.textContent = "ERRORE: Valore non valido";
      block.append(wrong);
    }

    quizForm.append(block);
  });
  updateSubmitState();
}

function saveField(target) {
  const question = currentQuiz.questions.find((item) => item.id === target.name);
  if (!question) return;

  if (target.type === "checkbox") {
    currentAnswers[target.name] = [...quizForm.querySelectorAll(`input[name="${target.name}"]:checked`)].map((item) => item.value);
  } else {
    currentAnswers[target.name] = target.value;
  }

  const block = quizForm.querySelector(`[data-question-id="${target.name}"]`);
  block?.classList.remove("has-error");
  block?.querySelector(".field-result.bad")?.remove();
  block?.querySelector(".field-error")?.classList.add("hidden");
  currentWrongQuestions = currentWrongQuestions.filter((id) => id !== target.name);
  updateSubmitState();
}

function updateSubmitState() {
  if (!currentQuiz) return;
  const complete = currentQuiz.questions.every((question) => answerIsFilled(question, currentAnswers[question.id]));
  submitQuizButton.disabled = !complete;
  submitQuizButton.classList.toggle("disabled", !complete);
}

function validateRequired() {
  let valid = true;
  currentQuiz.questions.forEach((question) => {
    const filled = answerIsFilled(question, currentAnswers[question.id]);
    const block = quizForm.querySelector(`[data-question-id="${question.id}"]`);
    block?.querySelector(".field-error")?.classList.toggle("hidden", filled);
    valid = valid && filled;
  });
  return valid;
}

function getAnswerText(question) {
  const value = currentAnswers[question.id];
  if (Array.isArray(value)) return value.join(", ");
  return value || "-";
}

function renderReview() {
  reviewAccept.checked = false;
  sendReviewButton.disabled = true;
  sendReviewButton.classList.add("disabled");
  reviewList.innerHTML = currentQuiz.questions.map((question) => `
    <div class="review-row">
      <strong>${question.label.replace(/^\*?\s*/, "")}</strong>
      <span>${getAnswerText(question)}</span>
    </div>
  `).join("");
  setTitle("Riepilogo dati inseriti");
  showView("review");
}

async function submitQuiz() {
  if (!validateRequired()) return;

  currentWrongQuestions = currentQuiz.questions
    .filter((question) => !answerIsCorrect(question, currentAnswers[question.id]))
    .map((question) => question.id);

  if (currentWrongQuestions.length > 0) {
    renderQuizForm();
    setTitle("Inserimento dati");
    showView("quiz");
    quizForm.querySelector(".has-error")?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  const correct = currentQuiz.questions.filter((question) => answerIsCorrect(question, currentAnswers[question.id])).length;
  const total = currentQuiz.questions.length;
  const score = Math.round((correct / total) * 100);
  const durationSeconds = quizStartedAt ? Math.max(1, Math.round((Date.now() - quizStartedAt) / 1000)) : 0;

  try {
    await api.saveAttempt({
      username: currentUser.username,
      userName: currentUser.name,
      roundId: currentRound.id,
      roundNumber: currentRound.number,
      quizSlot: currentQuiz.slot,
      quizId: currentQuiz.id,
      quizTitle: currentQuiz.title,
      correct,
      total,
      score,
      durationSeconds,
    });
  } catch (error) {
    modalText.textContent = `${error.message}. Rientra nella prova generale per vedere lo stato aggiornato.`;
    modal.classList.remove("hidden");
    return;
  }

  modalText.textContent = `Hai completato ${currentQuiz.title}: ${correct} risposte corrette su ${total} in ${formatDuration(durationSeconds)}. Il tentativo e stato registrato nel pannello admin.`;
  modal.classList.remove("hidden");
}

function renderAttemptRows(attempts) {
  return attempts.length
    ? attempts.map((attempt) => `
        <tr>
          <td>${attempt.userName || attempt.username}</td>
          <td>${attempt.roundNumber || "-"}</td>
          <td>${attempt.quizTitle}</td>
          <td>${attempt.correct}/${attempt.total} (${attempt.score}%)</td>
          <td>${formatDuration(attempt.durationSeconds)}</td>
          <td>${new Date(attempt.createdAt).toLocaleString("it-IT")}</td>
        </tr>
      `).join("")
    : `<tr><td colspan="6">Nessun tentativo registrato.</td></tr>`;
}

function completedSessionCount(username) {
  const groups = new Map();
  currentAttempts
    .filter((attempt) => attempt.username === username)
    .forEach((attempt) => {
      const key = attempt.roundId || `session-${attempt.roundNumber || "n"}`;
      groups.set(key, (groups.get(key) || new Set()).add(Number(attempt.quizSlot)));
    });

  return [...groups.values()].filter((slots) => slots.size >= 3).length;
}

async function renderAdmin() {
  await loadSessionData();
  setTitle("Pannello amministratore");
  const activeUsers = new Set(currentAttempts.map((attempt) => attempt.username));
  const averageSeconds = currentAttempts.length
    ? Math.round(currentAttempts.reduce((total, attempt) => total + (Number(attempt.durationSeconds) || 0), 0) / currentAttempts.length)
    : 0;
  const completedSessions = adminParticipants.reduce((total, user) => total + completedSessionCount(user.username), 0);

  adminSummary.innerHTML = `
    <article class="summary-card"><strong>${currentAttempts.length}</strong><span>Prove inviate totali</span></article>
    <article class="summary-card"><strong>${activeUsers.size}</strong><span>Utenti attivi</span></article>
    <article class="summary-card"><strong>${completedSessions}</strong><span>Sessioni completate</span></article>
    <article class="summary-card"><strong>${formatDuration(averageSeconds)}</strong><span>Tempo medio prova</span></article>
  `;

  renderClickerButtons();
  renderAdminTable();
  showView("admin");
}

function renderClickerButtons() {
  clickerButtons.innerHTML = "";
  const buttons = [{ username: "all", name: "Tutti" }, ...adminParticipants];

  buttons.forEach((user) => {
    const visible = user.username === "all"
      ? currentAttempts
      : currentAttempts.filter((attempt) => attempt.username === user.username);
    const currentCount = user.username === "all"
      ? currentAttempts.length
      : visible.length;
    const button = document.createElement("button");
    button.className = "clicker-button";
    button.type = "button";
    button.classList.toggle("active", selectedAdminUser === user.username);
    button.innerHTML = `
      <strong>${user.name}</strong>
      <span>${currentCount} prove inviate</span>
      <span>${user.username === "all" ? "storico completo" : `${completedSessionCount(user.username)} sessioni complete`}</span>
    `;
    button.addEventListener("click", () => {
      selectedAdminUser = user.username;
      renderClickerButtons();
      renderAdminTable();
    });
    clickerButtons.append(button);
  });
}

function renderAdminTable() {
  const selected = adminParticipants.find((user) => user.username === selectedAdminUser);
  const visibleAttempts = selectedAdminUser === "all"
    ? currentAttempts
    : currentAttempts.filter((attempt) => attempt.username === selectedAdminUser);
  const averageSeconds = visibleAttempts.length
    ? Math.round(visibleAttempts.reduce((total, attempt) => total + (Number(attempt.durationSeconds) || 0), 0) / visibleAttempts.length)
    : 0;

  attemptTableTitle.textContent = selected ? `Registro prove di ${selected.name}` : "Registro prove generale";
  selectedClickerSummary.textContent = selected
    ? `${selected.name}: ${visibleAttempts.length} prove totali, ${completedSessionCount(selected.username)} sessioni complete, tempo medio ${formatDuration(averageSeconds)}.`
    : `Tutti i partecipanti: ${visibleAttempts.length} prove registrate nello storico.`;
  attemptTable.innerHTML = renderAttemptRows(visibleAttempts);
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginError.classList.add("hidden");
  const username = document.querySelector("#username").value.trim();
  const password = document.querySelector("#password").value;

  try {
    const data = await api.login(username, password);
    currentUser = data.user;
    loginForm.reset();
    if (currentUser.role === "admin") {
      await renderAdmin();
    } else {
      await renderDashboard();
    }
  } catch {
    loginError.classList.remove("hidden");
  }
});

reloadGateButton.addEventListener("click", openSelectedQuiz);
exitReloadButton.addEventListener("click", renderDashboard);

quizForm.addEventListener("input", (event) => {
  if (event.target.matches("input, select")) saveField(event.target);
});

quizForm.addEventListener("change", (event) => {
  if (event.target.matches("input, select")) saveField(event.target);
});

submitQuizButton.addEventListener("click", () => {
  if (validateRequired()) renderReview();
});
backToDashboardButton.addEventListener("click", renderDashboard);
exitQuizButton.addEventListener("click", renderDashboard);

reviewAccept.addEventListener("change", () => {
  sendReviewButton.disabled = !reviewAccept.checked;
  sendReviewButton.classList.toggle("disabled", !reviewAccept.checked);
});

sendReviewButton.addEventListener("click", submitQuiz);
modifyReviewButton.addEventListener("click", () => {
  setTitle("Inserimento dati");
  renderQuizForm();
  showView("quiz");
});
exitReviewButton.addEventListener("click", renderDashboard);

closeModalButton.addEventListener("click", () => {
  modal.classList.add("hidden");
  currentQuiz = null;
  if (currentUser?.role === "admin") {
    renderAdmin();
  } else {
    renderDashboard();
  }
});

reviewButton.addEventListener("click", () => {
  modal.classList.add("hidden");
});

logoutButton.addEventListener("click", () => {
  currentUser = null;
  currentRound = null;
  currentAttempts = [];
  currentQuizzes = [];
  currentQuiz = null;
  currentAnswers = {};
  setTitle("Convalida e invio della prova");
  showView("login");
});

resetStatsButton.addEventListener("click", async () => {
  const confirmed = window.confirm("Vuoi azzerare tutto lo storico dei tentativi?");
  if (!confirmed) return;
  await api.resetAttempts();
  selectedAdminUser = "all";
  await renderAdmin();
});

showView("login");
