const concepts = [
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
    note: "A sculpted N monogram",
    surface: "#121827",
    halo: "#243656",
    blue: "#609fff",
    light: "#c1d9ff",
    draw({ fill }) {
      fill("M16 82V18h15v55z M69 27l15-9v64H69z");
      fill("M16 18h17l51 64H67z", true);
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
];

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

const storageKey = "nexus-logo-shortlist-v1";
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
const gallery = document.querySelector("#gallery");
const template = document.querySelector("#logo-card");
const toggle = document.querySelector("#shortlist");
const count = document.querySelector("#shortlist-count");
const selection = document.querySelector("#selection");
const empty = document.querySelector("#empty");
let shortlistedOnly = false;

const cards = concepts.map((concept, index) => {
  const number = index + 1;
  const label = String(number).padStart(2, "0") + " · " + concept.name;
  const card = template.content.firstElementChild.cloneNode(true);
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
  count.textContent = favorites.size;
  selection.hidden = favorites.size === 0;
  selection.textContent =
    "Shortlisted " + [...favorites].sort((a, b) => a - b).join(", ");
  empty.hidden = !shortlistedOnly || favorites.size > 0;
}

toggle.addEventListener("click", () => {
  shortlistedOnly = !shortlistedOnly;
  refresh();
});
refresh();
