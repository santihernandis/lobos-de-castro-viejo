// Lógica pura del juego (sin DOM): roles, código de partida, reparto y reglas.
(function (root) {
  "use strict";

  // El orden de `bit` forma parte del formato del código: no cambiarlo.
  const ROLES = {
    lobo: { nombre: "Hombre lobo", bando: "lobos", icono: "🐺",
      texto: "Cada noche eliges con los demás lobos a una víctima. De día, disimula.",
      meta: "Gana la manada cuando iguala o supera al resto del pueblo." },
    aldeano: { nombre: "Aldeano", bando: "pueblo", icono: "🌾",
      texto: "No tienes poderes. Tus armas son la palabra, la memoria y tu voto.",
      meta: "Gana el pueblo cuando no queda ningún lobo." },
    vidente: { bit: 0, nombre: "Vidente", bando: "pueblo", icono: "🔮",
      texto: "Cada noche señalas a un jugador y el narrador te muestra si es lobo." },
    bruja: { bit: 1, nombre: "Bruja", bando: "pueblo", icono: "🧪",
      texto: "Tienes una poción de vida y una de muerte. Cada una se usa una sola vez en toda la partida." },
    cazador: { bit: 2, nombre: "Cazador", bando: "pueblo", icono: "🏹",
      texto: "Cuando mueres, disparas y te llevas contigo a quien tú elijas." },
    cupido: { bit: 3, nombre: "Cupido", bando: "pueblo", icono: "💘",
      texto: "La primera noche enamoras a dos jugadores. Si uno muere, el otro muere de pena." },
    nina: { bit: 4, nombre: "La Niña", bando: "pueblo", icono: "👧",
      texto: "Mientras cazan los lobos puedes entreabrir los ojos para espiar. ¡Que no te pillen!" },
    guardian: { bit: 5, nombre: "Guardián", bando: "pueblo", icono: "🛡️",
      texto: "Cada noche proteges a un jugador de los lobos. No puedes repetir dos noches seguidas." },
    anciano: { bit: 6, nombre: "Árbol", bando: "pueblo", icono: "🌳",
      texto: "Resistes el primer ataque de los lobos. Si te mata el pueblo, la bruja o el cazador, el pueblo pierde sus poderes." },
    tonto: { bit: 7, nombre: "Tonto del pueblo", bando: "pueblo", icono: "🤪",
      texto: "Si te vota el pueblo, muestras tu carta y te salvas, pero ya no vuelves a votar." },
    oso: { bit: 8, nombre: "Domador del Oso", bando: "pueblo", icono: "🐻",
      texto: "Si al amanecer tienes a un lobo sentado a tu lado, el narrador aúlla: ¡AUUU!" },
    zorra: { bit: 9, nombre: "La Zorra", bando: "pueblo", icono: "🦊",
      texto: "De noche puedes señalar a alguien. Sabrás si hay un lobo entre esa persona y sus dos vecinos. Si no lo hay, pierdes el poder." },
  };
  const ESPECIALES = Object.keys(ROLES).filter((id) => ROLES[id].bit !== undefined);

  const MIN_JUGADORES = 5, MAX_JUGADORES = 30, MAX_LOBOS = 7;
  const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sin I, O, 0, 1

  function validar(cfg) {
    const n = cfg.jugadores, l = cfg.lobos;
    if (!Number.isInteger(n) || n < MIN_JUGADORES || n > MAX_JUGADORES)
      return `Tiene que haber entre ${MIN_JUGADORES} y ${MAX_JUGADORES} jugadores.`;
    if (!Number.isInteger(l) || l < 1 || l > MAX_LOBOS) return `Los lobos van de 1 a ${MAX_LOBOS}.`;
    if (l * 2 >= n) return "Hay demasiados lobos para tan poca gente.";
    if (l + cfg.especiales.length > n) return "Hay más cartas especiales que jugadores.";
    return null;
  }

  // 36 bits de datos + 4 de control = 8 caracteres.
  function control(v) {
    let c = 9;
    for (let i = 0; i < 9; i++) c = (c * 7 + Number((v >> BigInt(i * 4)) & 15n)) % 16;
    return BigInt(c);
  }

  function codificar(cfg) {
    let mascara = 0;
    for (const id of cfg.especiales) mascara |= 1 << ROLES[id].bit;
    const v = BigInt(cfg.jugadores) | (BigInt(cfg.lobos) << 5n) |
      (BigInt(mascara) << 8n) | (BigInt(cfg.semilla) << 18n);
    let x = v | (control(v) << 36n), s = "";
    for (let i = 0; i < 8; i++) { s = ALFABETO[Number(x & 31n)] + s; x >>= 5n; }
    return s.slice(0, 4) + "-" + s.slice(4);
  }

  function decodificar(codigo) {
    const s = String(codigo).toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (s.length !== 8) return null;
    let x = 0n;
    for (const ch of s) {
      const i = ALFABETO.indexOf(ch);
      if (i < 0) return null;
      x = (x << 5n) | BigInt(i);
    }
    const v = x & ((1n << 36n) - 1n);
    if (x >> 36n !== control(v)) return null;
    const mascara = Number((v >> 8n) & 1023n);
    const cfg = {
      jugadores: Number(v & 31n),
      lobos: Number((v >> 5n) & 7n),
      especiales: ESPECIALES.filter((id) => mascara & (1 << ROLES[id].bit)),
      semilla: Number(v >> 18n),
    };
    return validar(cfg) ? null : cfg;
  }

  // Generador determinista: todos los teléfonos obtienen el mismo reparto.
  function azar(semilla) {
    let a = semilla >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function repartir(cfg) {
    const mazo = Array(cfg.lobos).fill("lobo").concat(cfg.especiales);
    while (mazo.length < cfg.jugadores) mazo.push("aldeano");
    const r = azar(cfg.semilla);
    for (let i = mazo.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [mazo[i], mazo[j]] = [mazo[j], mazo[i]];
    }
    return mazo;
  }

  // ---------- Estado de la partida (lo lleva el narrador) ----------

  function nuevaPartida(cfg, nombres) {
    return {
      jugadores: repartir(cfg).map((rol, i) => ({
        n: i + 1, nombre: (nombres && nombres[i]) || `Jugador ${i + 1}`, rol, vivo: true, voto: true,
      })),
      noche: 1, paso: 0, fase: "noche",
      amantes: [], alguacil: null, protegido: null, protegidoAntes: null,
      victima: null, curar: false, envenenado: null,
      vidaUsada: false, muerteUsada: false, ancianoHerido: false, sinPoderes: false,
      zorraResultado: null, zorraSinPoder: false,
      porDisparar: [], avisos: [], registro: [],
    };
  }

  const jugador = (s, n) => s.jugadores[n - 1];
  const vivos = (s) => s.jugadores.filter((j) => j.vivo);

  function matar(s, n, causa) {
    const j = jugador(s, n);
    if (!j || !j.vivo) return;
    j.vivo = false;
    s.avisos.push(`Muere ${j.nombre} (${ROLES[j.rol].nombre}): ${causa}.`);
    s.registro.push(`${s.fase === "noche" ? "Noche" : "Día"} ${s.noche}: ${j.nombre}, ${causa}.`);
    if (j.rol === "anciano" && ["voto", "poción", "disparo"].some((c) => causa.includes(c))) {
      s.sinPoderes = true;
      s.avisos.push("Ha caído el Árbol a manos del pueblo: los poderes especiales se pierden.");
    }
    if (j.rol === "cazador" && !s.sinPoderes) s.porDisparar.push(n);
    if (s.alguacil === n) {
      s.alguacil = null;
      s.avisos.push(`${j.nombre} era Alguacil: antes de irse nombra sucesor.`);
    }
    if (s.amantes.includes(n)) matar(s, s.amantes.find((m) => m !== n), "muere de pena");
  }

  function amanecer(s) {
    s.fase = "dia";
    s.paso = 0;
    s.avisos = [];
    const v = s.victima;
    if (v && v !== s.protegido && !s.curar) {
      if (jugador(s, v).rol === "anciano" && !s.ancianoHerido && !s.sinPoderes) {
        s.ancianoHerido = true;
      } else matar(s, v, "atacado por los lobos");
    }
    if (s.envenenado) matar(s, s.envenenado, "envenenado con una poción");
    if (s.zorraResultado === "fallo") s.zorraSinPoder = true;
    if (s.curar) s.vidaUsada = true;
    if (s.envenenado) s.muerteUsada = true;
    if (!s.avisos.length) s.avisos.push("Esta noche no ha muerto nadie.");
  }

  function linchar(s, n) {
    s.avisos = [];
    const j = jugador(s, n);
    if (j.rol === "tonto" && j.voto && !s.sinPoderes) {
      j.voto = false;
      s.avisos.push(`${j.nombre} es el Tonto del pueblo: se salva, pero pierde el voto.`);
      return;
    }
    matar(s, n, "expulsado por el voto del pueblo");
  }

  function disparar(s, objetivo) {
    s.porDisparar.shift();
    if (objetivo) matar(s, objetivo, "recibe el disparo del Cazador");
  }

  function anochecer(s) {
    s.fase = "noche";
    s.noche += 1;
    s.paso = 0;
    s.protegidoAntes = s.protegido;
    s.protegido = s.victima = s.envenenado = null;
    s.curar = false;
    s.zorraResultado = null;
    s.avisos = [];
  }

  function ganador(s) {
    const v = vivos(s);
    if (!v.length) return "Nadie: Castro Viejo queda desierto.";
    const lobos = v.filter((j) => j.rol === "lobo").length;
    const mixtos = s.amantes.length === 2 &&
      (jugador(s, s.amantes[0]).rol === "lobo") !== (jugador(s, s.amantes[1]).rol === "lobo");
    const amantesVivos = mixtos && s.amantes.every((n) => jugador(s, n).vivo);
    if (amantesVivos && v.length === 2) return "¡Ganan los Enamorados!";
    if (!lobos) return "¡Gana el pueblo!";
    if (lobos >= v.length - lobos && !amantesVivos) return "¡Ganan los lobos!";
    return null;
  }

  const api = {
    ROLES, ESPECIALES, MIN_JUGADORES, MAX_JUGADORES, MAX_LOBOS,
    validar, codificar, decodificar, repartir, nuevaPartida, jugador, vivos,
    matar, amanecer, linchar, disparar, anochecer, ganador,
  };
  if (typeof module !== "undefined") module.exports = api;
  else root.Juego = api;
})(this);
