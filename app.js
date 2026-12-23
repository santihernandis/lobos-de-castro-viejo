"use strict";
const J = window.Juego;
const app = document.getElementById("app");

// ---------- utilidades ----------
function h(tag, attrs, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...hijos.flat(Infinity).filter((x) => x != null && x !== false));
  return el;
}
const memoria = {};
const guardar = (k, v) => { memoria[k] = JSON.stringify(v); try { localStorage.setItem("lobos." + k, memoria[k]); } catch (e) {} };
const leer = (k) => { try { return JSON.parse(localStorage.getItem("lobos." + k)); } catch (e) { return JSON.parse(memoria[k] || "null"); } };
function pintar(...nodos) { app.replaceChildren(...nodos.flat(Infinity).filter(Boolean)); }
function ir(hash) { if (location.hash === hash) ruta(); else location.hash = hash; }
const boton = (texto, alPulsar, clase) => h("button", { class: clase || "", type: "button", onclick: alPulsar }, texto);
const volver = () => h("a", { href: "#", class: "volver" }, "← Inicio");

// ---------- inicio ----------
function inicio() {
  pintar(
    h("header", { class: "portada" },
      h("div", { class: "luna", "aria-hidden": "true" }, "🐺"),
      h("h1", {}, "Los Lobos de Castro Viejo"),
      h("p", {}, "Cada teléfono es una carta. Uno lleva la voz del narrador.")),
    boton("🎭 Soy jugador", () => ir("#carta"), "grande"),
    boton("📖 Soy el narrador", () => ir("#narrador"), "grande secundario"),
    boton("Cómo se juega", () => ir("#reglas"), "enlace"),
  );
}

// ---------- jugador ----------
function carta(codigoInicial) {
  const previo = leer("carta");
  if (!codigoInicial && previo) return verCarta(previo.codigo, previo.n);
  const campo = h("input", { value: codigoInicial || "", placeholder: "ABCD-EFGH", maxlength: 9,
    autocapitalize: "characters", autocomplete: "off", "aria-label": "Código de la partida" });
  const error = h("p", { class: "error", role: "alert" });
  const asientos = h("div", {});
  function buscar() {
    const cfg = J.decodificar(campo.value);
    asientos.replaceChildren();
    error.textContent = !cfg && campo.value.replace("-", "").length >= 8 ? "Ese código no es válido." : "";
    if (!cfg) return;
    const codigo = J.codificar(cfg);
    asientos.append(
      h("h2", {}, "¿Qué número te ha dado el narrador?"),
      h("div", { class: "rejilla" }, Array.from({ length: cfg.jugadores }, (_, i) =>
        boton(String(i + 1), () => {
          guardar("carta", { codigo, n: i + 1 });
          verCarta(codigo, i + 1);
          history.replaceState(null, "", "#carta");
        }))));
  }
  campo.addEventListener("input", buscar);
  pintar(volver(), h("h1", {}, "Tu carta"), h("p", {}, "Escribe el código de la partida."), campo, error, asientos);
  buscar();
}

function verCarta(codigo, n) {
  const cfg = J.decodificar(codigo);
  if (!cfg) { guardar("carta", null); return carta(); }
  const id = J.repartir(cfg)[n - 1], rol = J.ROLES[id];
  if (!rol) { guardar("carta", null); return carta(codigo); }
  const el = h("div", { class: "naipe", role: "button", tabindex: 0 });
  const tapar = () => {
    el.className = "naipe";
    el.replaceChildren(h("div", { class: "icono" }, "🌕"), h("h2", {}, "Castro Viejo"),
      h("p", {}, "Mantén pulsado para ver tu carta"));
  };
  const ver = () => {
    el.className = "naipe visible " + rol.bando;
    el.replaceChildren(h("div", { class: "icono" }, rol.icono), h("h2", {}, rol.nombre),
      h("p", {}, rol.texto), h("p", { class: "meta" }, rol.meta || J.ROLES.aldeano.meta));
  };
  el.addEventListener("pointerdown", ver);
  for (const e of ["pointerup", "pointerleave", "pointercancel", "blur"]) el.addEventListener(e, tapar);
  el.addEventListener("contextmenu", (e) => e.preventDefault());
  el.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); ver(); } });
  el.addEventListener("keyup", tapar);
  tapar();
  pintar(volver(), h("p", { class: "datos" }, `Jugador ${n} · partida ${codigo}`), el,
    boton("Salir de esta partida", () => {
      if (confirm("¿Borrar tu carta de este teléfono?")) { guardar("carta", null); ir("#"); }
    }, "enlace"));
}

// ---------- narrador: preparar ----------
function preparar() {
  const cfg = leer("ajustes") || { jugadores: 8, lobos: 2, especiales: ["vidente", "bruja", "cazador"], nombres: [] };
  const redibujar = () => {
    guardar("ajustes", cfg);
    const error = J.validar(cfg);
    const contador = (titulo, clave, min, max) => h("div", { class: "contador" }, h("span", {}, titulo),
      boton("−", () => { cfg[clave] = Math.max(min, cfg[clave] - 1); redibujar(); }),
      h("strong", {}, String(cfg[clave])),
      boton("+", () => { cfg[clave] = Math.min(max, cfg[clave] + 1); redibujar(); }));
    const aldeanos = cfg.jugadores - cfg.lobos - cfg.especiales.length;
    const y = scrollY;
    pintar(volver(), h("h1", {}, "Nueva partida"),
      h("p", {}, "El narrador no cuenta como jugador."),
      contador("Jugadores", "jugadores", J.MIN_JUGADORES, J.MAX_JUGADORES),
      contador("Hombres lobo", "lobos", 1, J.MAX_LOBOS),
      h("h2", {}, "Personajes especiales"),
      J.ESPECIALES.map((id) => h("label", { class: "rol" },
        h("input", { type: "checkbox", checked: cfg.especiales.includes(id), onchange: (e) => {
          cfg.especiales = J.ESPECIALES.filter((x) => x === id ? e.target.checked : cfg.especiales.includes(x));
          redibujar();
        } }),
        h("span", {}, h("strong", {}, `${J.ROLES[id].icono} ${J.ROLES[id].nombre}`), h("small", {}, J.ROLES[id].texto)))),
      h("p", { class: error ? "error" : "datos" }, error || `Aldeanos sin poderes: ${aldeanos}`),
      h("details", {}, h("summary", {}, "Nombres de los jugadores (opcional)"),
        Array.from({ length: cfg.jugadores }, (_, i) => h("input", {
          value: cfg.nombres[i] || "", placeholder: `Jugador ${i + 1}`, maxlength: 20, "aria-label": `Nombre ${i + 1}`,
          oninput: (e) => { cfg.nombres[i] = e.target.value.trim(); guardar("ajustes", cfg); } }))),
      h("button", { class: "grande", type: "button", disabled: !!error, onclick: () => {
        const semilla = crypto.getRandomValues(new Uint32Array(1))[0] % (1 << 18);
        const partida = { ...cfg, semilla };
        guardar("partida", { codigo: J.codificar(partida), estado: J.nuevaPartida(partida, cfg.nombres),
          historial: [], empezada: false });
        narrador();
        scrollTo(0, 0);
      } }, "Repartir cartas"));
    scrollTo(0, y);
  };
  redibujar();
}

// ---------- narrador: partida ----------
function narrador() {
  const p = leer("partida");
  if (!p) return preparar();
  if (!p.empezada) return sala(p);
  dirigir(p);
}

function terminar() {
  if (confirm("¿Terminar esta partida y preparar otra?")) { guardar("partida", null); preparar(); scrollTo(0, 0); }
}

function sala(p) {
  const url = location.href.split("#")[0] + "#carta=" + p.codigo;
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  const imagen = h("div", { class: "qr" });
  imagen.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 4, scalable: true });
  pintar(volver(), h("h1", {}, "Reparte las cartas"),
    h("p", {}, "Cada jugador escanea el QR con su cámara y elige el número que tú le digas."),
    imagen, h("p", { class: "codigo" }, p.codigo),
    h("ol", { class: "lista" }, p.estado.jugadores.map((j) => h("li", {}, j.nombre))),
    h("p", { class: "aviso" }, "No dejes que nadie toque este teléfono a partir de ahora."),
    boton("Todos tienen su carta: empezar", () => { p.empezada = true; guardar("partida", p); narrador(); scrollTo(0, 0); }, "grande"),
    boton("Cancelar partida", terminar, "enlace"));
}

function dirigir(p) {
  const s = p.estado;
  // Toda acción guarda una copia previa para poder deshacer.
  const hacer = (fn, arriba) => {
    p.historial.push(JSON.stringify(s));
    if (p.historial.length > 60) p.historial.shift();
    fn();
    guardar("partida", p);
    narrador();
    if (arriba) scrollTo(0, 0);
  };

  const elegir = (sel, alTocar, filtro) => h("div", { class: "fichas" }, J.vivos(s).filter(filtro || (() => true)).map((j) =>
    boton(`${j.n}. ${j.nombre}`, () => hacer(() => alTocar(j.n)), sel(j.n) ? "ficha activa" : "ficha")));
  const quien = (rol) => s.jugadores.filter((j) => j.rol === rol)
    .map((j) => j.nombre + (j.vivo ? "" : " (†)")).join(", ");
  const di = (t) => h("blockquote", {}, t);
  const nota = (t) => h("p", { class: "nota" }, t);
  const hay = (rol) => s.jugadores.some((j) => j.rol === rol);
  const activo = (rol) => s.jugadores.some((j) => j.rol === rol && j.vivo);

  // Elegir no redibuja la pantalla, así el reloj sigue corriendo.
  function votacion() {
    const confirmar = h("div", {});
    const fichas = h("div", { class: "fichas" }, J.vivos(s).map((j) => boton(`${j.n}. ${j.nombre}`, (e) => {
      for (const b of fichas.children) b.className = b === e.target ? "ficha activa" : "ficha";
      confirmar.replaceChildren(boton(`Expulsar a ${j.nombre}`,
        () => hacer(() => { s.linchado = s.noche; J.linchar(s, j.n); }, true), "grande"));
    }, "ficha")));
    return [h("p", { class: "nota" }, "Puedes expulsar cuando quieras, aunque no hayan pasado los 3 minutos."), fichas, confirmar];
  }

  function pasosNoche() {
    const pasos = [["Cae la noche", () => [
      di("«La noche cae sobre Castro Viejo. Todo el mundo cierra los ojos.»"),
      nota("Espera a que todos los tengan cerrados.")]]];
    // Los personajes muertos se siguen llamando para no dar pistas.
    const inactivo = (rol) => !activo(rol) || s.sinPoderes;
    const fingir = (rol) => inactivo(rol) && nota("Ya no puede actuar: di la frase igualmente, espera unos segundos y sigue.");

    if (s.noche === 1 && hay("cupido")) {
      pasos.push(["Cupido", () => [nota(`Es: ${quien("cupido")}`),
        di("«Cupido, abre los ojos y señala a dos personas que se van a enamorar.»"),
        elegir((n) => s.amantes.includes(n), (n) => {
          s.amantes = s.amantes.includes(n) ? s.amantes.filter((x) => x !== n) : [...s.amantes, n].slice(-2);
        }), di("«Cupido, cierra los ojos.»")]]);
      pasos.push(["Los enamorados", () => [
        nota(s.amantes.length === 2 ? "Toca en el hombro a: " + s.amantes.map((n) => J.jugador(s, n).nombre).join(" y ")
          : "Vuelve atrás y elige a dos personas."),
        di("«Los enamorados abren los ojos, se miran… y los vuelven a cerrar.»")]]);
    }
    if (hay("guardian")) pasos.push(["Guardián", () => [nota(`Es: ${quien("guardian")}`),
      di("«El Guardián abre los ojos. ¿A quién proteges esta noche?»"), fingir("guardian"),
      !inactivo("guardian") && elegir((n) => s.protegido === n, (n) => { s.protegido = s.protegido === n ? null : n; },
        (j) => j.n !== s.protegidoAntes),
      di("«El Guardián cierra los ojos.»")]]);
    if (hay("vidente")) pasos.push(["Vidente", () => [nota(`Es: ${quien("vidente")}`),
      di("«La Vidente abre los ojos y señala a quien quiere conocer.»"), fingir("vidente"),
      !inactivo("vidente") && h("details", {}, h("summary", {}, "Ver quién es cada uno (responde con un gesto)"),
        h("ul", { class: "lista" }, J.vivos(s).map((j) => h("li", {}, `${j.n}. ${j.nombre}: ${j.rol === "lobo" ? "🐺 LOBO" : "no es lobo"}`)))),
      di("«La Vidente cierra los ojos.»")]]);
    if (hay("zorra")) pasos.push(["La Zorra", () => [nota(`Es: ${quien("zorra")}`),
      di("«La Zorra abre los ojos. Si quieres usar tu olfato, señala a una persona.»"),
      inactivo("zorra") || s.zorraSinPoder ? nota("Ya no puede actuar: di la frase igualmente, espera unos segundos y sigue.") : [
        nota("Mira a la persona señalada y a quien tiene a su izquierda y a su derecha. ¿Hay algún lobo entre los tres?"),
        nota(`Lobos vivos: ${J.vivos(s).filter((j) => j.rol === "lobo").map((j) => j.nombre).join(", ")}`),
        h("div", { class: "fichas" }, [["acierto", "Sí, ha acertado"], ["fallo", "No, ha fallado"]].map(([v, t]) =>
          boton(t, () => hacer(() => { s.zorraResultado = s.zorraResultado === v ? null : v; }),
            s.zorraResultado === v ? "ficha activa" : "ficha"))),
        s.zorraResultado === "acierto" && nota("Dile con un gesto que ha acertado. Conserva el poder."),
        s.zorraResultado === "fallo" && nota("Dile con un gesto que ha fallado. Pierde el poder."),
        !s.zorraResultado && nota("Si no quiere usarlo, sigue sin marcar nada.")],
      di("«La Zorra cierra los ojos.»")]]);
    pasos.push(["Los hombres lobo", () => [nota(`Son: ${quien("lobo")}`),
      s.noche === 1 && nota("La primera noche, deja que se reconozcan."),
      activo("nina") && !s.sinPoderes && nota(`La Niña (${quien("nina")}) puede espiar ahora.`),
      di("«Los hombres lobo abren los ojos y eligen a su víctima.»"),
      elegir((n) => s.victima === n, (n) => { s.victima = s.victima === n ? null : n; }, (j) => j.rol !== "lobo"),
      di("«Los lobos cierran los ojos.»")]]);
    if (hay("bruja")) pasos.push(["Bruja", () => [nota(`Es: ${quien("bruja")}`),
      di("«La Bruja abre los ojos. Esta es la víctima de los lobos. ¿La salvas? ¿Envenenas a alguien?»"), fingir("bruja"),
      !inactivo("bruja") && [
        nota(s.victima ? `Señálale a la víctima: ${J.jugador(s, s.victima).nombre}` : "Los lobos no han elegido víctima."),
        s.vidaUsada ? nota("Poción de vida ya gastada.") : s.victima &&
          boton(s.curar ? "✓ La salva con la poción de vida" : "Usar poción de vida",
            () => hacer(() => { s.curar = !s.curar; }), s.curar ? "activa" : "secundario"),
        s.muerteUsada ? nota("Poción de muerte ya gastada.") : [h("h3", {}, "Poción de muerte"),
          elegir((n) => s.envenenado === n, (n) => { s.envenenado = s.envenenado === n ? null : n; })]],
      di("«La Bruja cierra los ojos.»")]]);
    pasos.push(["Amanece", () => [di("«Amanece en Castro Viejo. Todo el mundo abre los ojos.»"),
      nota("Pulsa el botón para saber qué ha pasado.")]]);
    return pasos;
  }

  const fin = J.ganador(s);
  const cabecera = [
    volver(),
    h("p", { class: "datos" }, `${s.fase === "noche" ? "🌙 Noche" : "☀️ Día"} ${s.noche} · ${J.vivos(s).length} vivos · código ${p.codigo}`),
  ];
  let cuerpo;

  if (s.porDisparar.length) {
    const c = J.jugador(s, s.porDisparar[0]);
    cuerpo = [h("h1", {}, "🏹 El Cazador dispara"), s.avisos.map(nota),
      di(`«${c.nombre}, antes de caer, ¿a quién te llevas contigo?»`),
      elegir(() => false, (n) => J.disparar(s, n))];
  } else if (fin) {
    cuerpo = [h("h1", {}, fin), s.avisos.map(nota), h("h2", {}, "Crónica"),
      h("ul", { class: "lista" }, s.registro.map((t) => h("li", {}, t))),
      boton("Nueva partida", terminar, "grande")];
  } else if (s.fase === "noche") {
    const pasos = pasosNoche();
    const [titulo, contenido] = pasos[s.paso];
    const ultimo = s.paso === pasos.length - 1;
    cuerpo = [h("p", { class: "datos" }, `Paso ${s.paso + 1} de ${pasos.length}`), h("h1", {}, titulo), contenido(),
      boton(ultimo ? "Ver el resultado de la noche" : "Siguiente →",
        () => hacer(() => { if (ultimo) J.amanecer(s); else s.paso++; }, true), "grande")];
  } else {
    cuerpo = [h("h1", {}, "El día"), s.avisos.map((t) => h("p", { class: "aviso" }, t)),
      di("Anuncia quién ha muerto y que enseñe su carta. Los muertos no hablan ni votan."),
      activo("oso") && !s.sinPoderes && h("div", { class: "aviso" },
        h("strong", {}, "🐻 ¿Toca decir AU?"),
        h("p", {}, `Domador del Oso: ${J.vivos(s).find((j) => j.rol === "oso").nombre}. Mira a sus vecinos vivos, a izquierda y derecha. Si alguno es lobo, di en voz alta «¡AUUU!». Si no, no digas nada.`),
        h("p", {}, `Lobos vivos: ${J.vivos(s).filter((j) => j.rol === "lobo").map((j) => j.nombre).join(", ")}`)),
      s.alguacil == null && [h("h2", {}, "⭐ Alguacil"),
        di("«El pueblo elige Alguacil. Su voto vale doble y decide los empates.»"),
        elegir(() => false, (n) => { s.alguacil = n; })],
      h("h2", {}, "Debate y votación"),
      di("«Tenéis unos minutos para discutir. Después, a la de tres, cada uno señala a un sospechoso.»"),
      temporizador(),
      h("h3", {}, "¿A quién expulsa el pueblo?"),
      s.linchado === s.noche ? nota("La votación de hoy ya está hecha.")
        : votacion(),
      boton("Que caiga la noche 🌙", () => hacer(() => J.anochecer(s), true), "grande")];
  }

  pintar(cabecera, cuerpo,
    p.historial.length ? boton("↶ Deshacer", () => {
      p.estado = JSON.parse(p.historial.pop());
      guardar("partida", p);
      narrador();
    }, "enlace") : null,
    h("details", {}, h("summary", {}, "👁 Jugadores y cartas (solo narrador)"),
      h("ul", { class: "lista" }, s.jugadores.map((j) => h("li", { class: j.vivo ? "" : "muerto" },
        `${j.n}. ${j.nombre}: ${J.ROLES[j.rol].icono} ${J.ROLES[j.rol].nombre}` +
        (s.alguacil === j.n ? " ⭐" : "") + (s.amantes.includes(j.n) ? " 💘" : "") + (j.voto ? "" : " (sin voto)"))))),
    h("details", {}, h("summary", {}, "📖 Reglas"), textoReglas()),
    boton("Terminar partida", terminar, "enlace"));
}

let reloj = null;
function temporizador() {
  clearInterval(reloj);
  const texto = h("strong", {}, "3:00");
  const b = boton("⏱ Empezar 3 minutos", () => {
    clearInterval(reloj);
    const fin = Date.now() + 180000;
    reloj = setInterval(() => {
      const q = Math.max(0, Math.round((fin - Date.now()) / 1000));
      texto.textContent = q ? `${Math.floor(q / 60)}:${String(q % 60).padStart(2, "0")}` : "¡Tiempo! A votar.";
      if (!q) { clearInterval(reloj); if (navigator.vibrate) navigator.vibrate(500); }
    }, 250);
  }, "secundario");
  return h("div", { class: "contador" }, b, texto);
}

// ---------- reglas ----------
function textoReglas() {
  return h("div", {},
    h("p", {}, "En Castro Viejo, algunos vecinos son hombres lobo. El pueblo intenta descubrirlos de día; ellos cazan de noche."),
    h("h3", {}, "Cada ronda"),
    h("ol", {},
      h("li", {}, "Noche: todos cierran los ojos y el narrador llama a los personajes uno a uno."),
      h("li", {}, "Amanecer: se anuncian las víctimas, que enseñan su carta."),
      h("li", {}, "Día: se debate y se vota a quién expulsar. El primer día se elige además un Alguacil.")),
    h("p", {}, "Los muertos callan. Nadie puede enseñar su teléfono a otro jugador."),
    h("h3", {}, "Cómo se gana"),
    h("p", {}, "El pueblo gana si elimina a todos los lobos. Los lobos, si igualan o superan al resto. Si los enamorados son de bandos distintos, ganan quedándose solos."),
    h("h3", {}, "Personajes"),
    Object.values(J.ROLES).map((r) => h("p", {}, h("strong", {}, `${r.icono} ${r.nombre}. `), r.texto)));
}

// ---------- rutas ----------
function ruta() {
  clearInterval(reloj);
  const hash = location.hash.slice(1);
  if (hash.startsWith("carta=")) {
    const codigo = hash.slice(6), previo = leer("carta");
    if (previo && previo.codigo !== codigo.toUpperCase()) guardar("carta", null);
    carta(codigo);
  } else if (hash === "carta") carta();
  else if (hash === "narrador") narrador();
  else if (hash === "reglas") pintar(volver(), h("h1", {}, "Cómo se juega"), textoReglas());
  else inicio();
  scrollTo(0, 0);
}
addEventListener("hashchange", ruta);
ruta();
