const originalConcepts = [
  {
    name: "Interlock",
    note: "Two connected bands",
    surface: "#101927",
    halo: "#203a5b",
    blue: "#78b8ff",
    light: "#d3e6ff",
    draw({ fill }) {
      fill("M15 69V40l25-25h24L28 51v18z M85 31v29L60 85H36l36-36V31z");
      fill("M35 60l25-25h13L48 60z M27 72h14L28 85H15z", true);
    },
  },
  {
    name: "Meridian",
    note: "Compass and center point",
    surface: "#151829",
    halo: "#292f57",
    blue: "#a0a8ff",
    light: "#e7e8ff",
    draw({ line, fill }) {
      line("M65 16a37 37 0 1 0 19 19", 6);
      fill("M80 20 63 63 20 80 37 37z", true);
      fill("M80 20 50 50 37 37z");
    },
  },
  {
    name: "Fold",
    note: "A sculpted N on flat charcoal",
    surface: "#141414",
    halo: "#141414",
    blue: "#f5f5f5",
    light: "#d9d9d9",
    draw({ fill }) {
      fill("M14 83V17h20l32 40V17h20v66H66L34 43v40z");
      fill("M14 17h20l52 66H66z", true);
    },
  },
  {
    name: "Junction",
    note: "Four paths meet",
    surface: "#101c23",
    halo: "#1d3949",
    blue: "#63cbf2",
    light: "#d4f7ff",
    draw({ line, dot }) {
      line("M24 24h10l16 26 18 20h8 M76 24H66L50 50 32 70h-8", 5);
      [
        [20, 24],
        [80, 24],
        [20, 72],
        [80, 72],
      ].forEach(([x, y]) => dot(x, y, 7));
      dot(50, 50, 10, true);
    },
  },
  {
    name: "Northstar",
    note: "A four-point spark",
    surface: "#191725",
    halo: "#333053",
    blue: "#aaa2ff",
    light: "#f0e9ff",
    draw({ fill }) {
      fill("M50 7Q55 39 91 50Q55 61 50 93Q43 60 9 50Q44 40 50 7Z", true);
      fill("M50 7Q55 39 91 50L50 50Z M50 50v43Q43 60 9 50Z");
    },
  },
  {
    name: "Aperture",
    note: "An open frame with a focal point",
    surface: "#101d24",
    halo: "#1e3d48",
    blue: "#67dae6",
    light: "#defaff",
    draw({ line, dot }) {
      line("M67 18H31a13 13 0 0 0-13 13v36", 9);
      line("M33 82h36a13 13 0 0 0 13-13V33", 9);
      dot(50, 50, 11, true);
    },
  },
  {
    name: "Signal",
    note: "Three ascending pulses",
    surface: "#131925",
    halo: "#233650",
    blue: "#7baeff",
    light: "#dbedff",
    draw({ line }) {
      line("M22 66l13-13", 10);
      line("M40 73l22-22", 10);
      line("M59 78l20-20V30", 10, true);
    },
  },
  {
    name: "Relay",
    note: "Two offset stair steps",
    surface: "#121e25",
    halo: "#244350",
    blue: "#72d5ee",
    light: "#d4f5ff",
    draw({ line }) {
      line("M18 49h22V28h22V14", 9);
      line("M18 71h24V50h22V29h18", 9, true);
      line("M40 87h23V66h19", 9);
    },
  },
  {
    name: "Orbit",
    note: "An elliptical ring around a core",
    surface: "#171826",
    halo: "#2e3453",
    blue: "#8c9dff",
    light: "#e6ebff",
    draw({ ctx, line, dot }) {
      ctx.save();
      ctx.translate(50, 50);
      ctx.rotate(-0.66);
      line("M-39 0a39 20 0 1 1 78 0a39 20 0 1 1-78 0", 5);
      dot(30, -13, 6, true);
      ctx.restore();
      dot(50, 50, 11, true);
    },
  },
  {
    name: "Keystone",
    note: "A layered diamond",
    surface: "#141c28",
    halo: "#2a3a4c",
    blue: "#80b5ed",
    light: "#dbeeff",
    draw({ fill, line }) {
      line("M16 64l34 21 34-21", 6);
      line("M16 51l34 21 34-21", 6);
      fill("M50 12 84 33 50 54 16 33z", true);
      fill("M50 12 84 33H50L16 33z");
    },
  },
  {
    name: "Weave",
    note: "Two bands threaded together",
    surface: "#121e2d",
    halo: "#223c62",
    blue: "#7aaeff",
    light: "#d5e6ff",
    draw({ line }) {
      line("M20 59V43c0-13 17-21 27-10l23 24c5 5 11 2 11-5V32", 9);
      line("M81 42v15c0 14-17 22-29 10L30 43c-5-5-10-2-10 5v20", 9, true);
      line("M38 23h14 M48 77h14", 5);
    },
  },
  {
    name: "Glyph",
    note: "An N drawn in one rounded stroke",
    surface: "#171826",
    halo: "#313253",
    blue: "#9899ff",
    light: "#e8e5ff",
    draw({ line, dot }) {
      line("M24 73V36c0-9 9-13 16-6l23 35c5 7 14 4 14-5V25", 10);
      dot(77, 25, 5, true);
    },
  },
  {
    name: "Citadel",
    note: "Three pillars and a stepped roof",
    surface: "#141c27",
    halo: "#263a51",
    blue: "#78ace8",
    light: "#dbedff",
    draw({ fill }) {
      fill("M14 42l19-9v44H14z M67 33l19 9v35H67z");
      fill("M38 30l12-6 12 6v47H38z", true);
    },
  },
  {
    name: "Prism",
    note: "Three faces of a triangular prism",
    surface: "#181827",
    halo: "#333254",
    blue: "#a1a5ff",
    light: "#eae7ff",
    draw({ ctx, fill }) {
      fill("M51 13 89 77 51 61 12 77z");
      fill("M51 13v48L12 77z", true);
      ctx.fillStyle = "#6c73d4";
      ctx.fill(new Path2D("M12 77 51 61 89 77 51 88z"));
    },
  },
  {
    name: "Passage",
    note: "An arch with a clear path through",
    surface: "#101f25",
    halo: "#23454b",
    blue: "#70d4d2",
    light: "#d7fffa",
    draw({ line }) {
      line("M18 76V47a32 32 0 0 1 64 0v29", 8);
      line("M36 76V48a14 14 0 0 1 28 0v28", 8, true);
      line("M47 79h6", 5);
    },
  },
  {
    name: "Mosaic",
    note: "Four tiles form a single mark",
    surface: "#112026",
    halo: "#23414f",
    blue: "#72c7ef",
    light: "#d7f4ff",
    draw({ fill }) {
      fill("M18 21h27v27H18z M55 52h27v27H55z");
      fill("M55 21h27v27H55V34z M18 66l13-14h14v27H18z", true);
    },
  },
  {
    name: "Latitude",
    note: "A globe drawn in horizontal bands",
    surface: "#151928",
    halo: "#2a3859",
    blue: "#85b5ff",
    light: "#e0eeff",
    draw({ line }) {
      line("M39 19h22 M25 33h50 M24 67h52 M39 81h22", 7);
      line("M15 50h70", 8, true);
    },
  },
  {
    name: "Waypoint",
    note: "A right turn and a starting point",
    surface: "#12202b",
    halo: "#223c58",
    blue: "#65baff",
    light: "#d6f1ff",
    draw({ line, dot }) {
      line("M25 65V48a15 15 0 0 1 15-15h37", 8);
      line("M62 18l16 15-16 15", 8, true);
      dot(25, 77, 9, true);
    },
  },
  {
    name: "Crown",
    note: "A pair of peaks over a straight base",
    surface: "#1b1827",
    halo: "#3a2f4d",
    blue: "#b49cf6",
    light: "#f1e7ff",
    draw({ fill }) {
      fill("M13 69 34 31l15 22 16-31 22 47H73L64 45 51 69z", true);
      fill("M13 69h74v10H13z");
    },
  },
  {
    name: "Eclipse",
    note: "A crescent around an offset disc",
    surface: "#141a2b",
    halo: "#292e58",
    blue: "#8e9fff",
    light: "#e6eaff",
    draw({ fill, dot }) {
      fill("M63 16A36 36 0 1 0 84 65 34 34 0 1 1 63 16z");
      dot(63, 43, 19, true);
    },
  },
];

const letterConcepts = [
  {
    name: "Bridge",
    note: "A wide N with a single curved join",
    draw({ line }) {
      line("M20 76V27c0-5 6-7 9-3l42 52c3 4 9 2 9-3V24", 12);
    },
  },
  {
    name: "Slant",
    note: "An angled N with square ends",
    draw({ fill }) {
      fill("M9 81l14-62h17l22 40 9-40h20L77 81H60L38 41l-9 40Z");
    },
  },
  {
    name: "Serif",
    note: "A classic N with wide feet",
    draw({ fill }) {
      fill(
        "M12 20h26l31 42V28l-11-3v-5h29v5l-10 3v53h-8L32 31v42l10 3v5H12v-5l12-3V28l-12-3Z",
      );
    },
  },
  {
    name: "Bow",
    note: "A flowing stroke with rounded ends",
    draw({ line }) {
      line("M23 77V41c0-18 16-21 25-6l5 32c7 15 24 12 24-5V23", 11);
    },
  },
  {
    name: "Step",
    note: "A pixel-shaped diagonal",
    draw({ fill }) {
      fill("M14 82V18h16v16h14v14h13v14h13V18h16v64H70V70H55V56H42V44H30v38Z");
    },
  },
  {
    name: "Skyline",
    note: "A split diagonal with space at both ends",
    draw({ line }) {
      line("M18 76V24l12 13 M41 47l18 19 M70 76l12 8V24", 10);
    },
  },
  {
    name: "Inline",
    note: "Parallel strokes trace the diagonal",
    draw({ line }) {
      line("M17 79V20l48 56V20 M28 79V49l27 30", 5);
      line("M76 20V82 M87 20V82", 5);
    },
  },
  {
    name: "Cutout",
    note: "An N cut out of a solid tile",
    draw({ ctx, fill }) {
      fill("M20 13h60q7 0 7 7v60q0 7-7 7H20q-7 0-7-7V20q0-7 7-7Z");
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      fill("M27 73V27h11l24 29V27h11v46H62L38 44v29Z");
      ctx.restore();
    },
  },
  {
    name: "Column",
    note: "A tall, condensed N with clipped corners",
    draw({ fill }) {
      fill("M26 89V20l10-9h7l17 44V11h14v69l-10 9h-7L40 45v44Z");
    },
  },
  {
    name: "Double",
    note: "A diagonal paired with offset uprights",
    draw({ fill }) {
      fill("M13 80V20h11v60Z M76 80V20h11v60Z M28 20h12l32 60H60Z");
    },
  },
].map((concept) => ({
  surface: "#171717",
  halo: "#171717",
  blue: "#f5f5f5",
  light: "#d9d9d9",
  ...concept,
}));

function paint(canvas, concept) {
  const ctx = canvas.getContext("2d");
  ctx.scale(canvas.width / 100, canvas.height / 100);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  concept.draw({
    ctx,
    fill(path, light = false) {
      ctx.fillStyle = light ? concept.light : concept.blue;
      ctx.fill(new Path2D(path));
    },
    line(path, width, light = false) {
      ctx.lineWidth = width;
      ctx.strokeStyle = light ? concept.light : concept.blue;
      ctx.stroke(new Path2D(path));
    },
    dot(x, y, radius, light = false) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = light ? concept.light : concept.blue;
      ctx.fill();
    },
  });
}

const gallery = document.querySelector("#gallery");
const isLetterSet = gallery.dataset.set === "letters";
const concepts = isLetterSet ? letterConcepts : originalConcepts;
const storageKey = isLetterSet
  ? "nexus-letter-shortlist-v1"
  : "nexus-logo-shortlist-v1";
const favorites = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (Array.isArray(saved)) {
    saved
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= concepts.length)
      .forEach((n) => favorites.add(n));
  }
} catch {
  // Shortlisting still works for this visit when device storage is unavailable.
}
const template = document.querySelector("#logo-card");
const toggle = document.querySelector("#shortlist");
const count = document.querySelector("#shortlist-count");
const selection = document.querySelector("#selection");
const empty = document.querySelector("#empty");
const newConcepts = document.querySelector("#new-concepts");
const firstIndex = gallery.dataset.set === "new" ? 10 : 0;
let shortlistedOnly = false;

const cards = concepts.slice(firstIndex).map((concept, index) => {
  const number = firstIndex + index + 1;
  const label = String(number).padStart(2, "0") + " · " + concept.name;
  const card = template.content.firstElementChild.cloneNode(true);
  card.id = "concept-" + number;
  card.style.setProperty("--surface", concept.surface);
  card.style.setProperty("--halo", concept.halo);
  card.querySelector("h2").textContent = label;
  card.querySelector(".caption p").textContent = concept.note;
  card.querySelectorAll("canvas").forEach((canvas) => paint(canvas, concept));
  const star = card.querySelector(".star");
  star.setAttribute("aria-label", "Shortlist " + label);
  star.addEventListener("click", () => {
    if (favorites.has(number)) favorites.delete(number);
    else favorites.add(number);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...favorites]));
    } catch {
      // Keep the in-memory selection.
    }
    refresh();
    if (card.hidden) toggle.focus();
  });
  if (number === 11 && firstIndex === 0) gallery.append(newConcepts);
  gallery.append(card);
  return { card, star, number };
});

function refresh() {
  for (const { card, star, number } of cards) {
    const selected = favorites.has(number);
    star.textContent = selected ? "★" : "☆";
    star.setAttribute("aria-pressed", String(selected));
    card.classList.toggle("selected", selected);
    card.hidden = shortlistedOnly && !selected;
  }
  toggle.setAttribute("aria-pressed", String(shortlistedOnly));
  const selectedNumbers = cards
    .map(({ number }) => number)
    .filter((number) => favorites.has(number));
  count.textContent = selectedNumbers.length;
  selection.hidden = selectedNumbers.length === 0;
  selection.textContent = "Shortlisted " + selectedNumbers.join(", ");
  empty.hidden = !shortlistedOnly || selectedNumbers.length > 0;
  newConcepts.hidden = isLetterSet || firstIndex !== 0 || shortlistedOnly;
}

toggle.addEventListener("click", () => {
  shortlistedOnly = !shortlistedOnly;
  refresh();
});
refresh();
if (location.hash === "#new-concepts") {
  requestAnimationFrame(() => newConcepts.scrollIntoView());
}
