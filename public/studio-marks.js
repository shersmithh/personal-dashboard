const marks = [
  [
    "Sillage",
    ({ shape }) => {
      shape(
        "M14 83V33Q14 16 29 16Q39 16 47 30L66 60Q73 72 85 72Q81 85 70 85Q60 85 52 72L33 41Q26 30 14 33Z",
        0,
      );
      shape("M14 36Q24 35 33 49V72L14 83Z", 1);
      shape("M86 69Q76 70 67 56V27L86 16Z", 2);
    },
  ],
  [
    "Vector",
    ({ shape }) => {
      shape("M6 82L28 18H49L35 58L14 82Z M51 82L65 42L86 18H94L72 82Z", 1);
      shape("M28 18H49L72 82H51Z", 0);
    },
  ],
  [
    "Confluence",
    ({ stroke }) => {
      for (let i = -2; i <= 2; i++) {
        const left = 21 + i * 5,
          right = 79 + i * 5;
        const top = 30 - i * 2,
          bottom = 70 - i * 2;
        stroke(
          `M${left} 80V${top} Q${left} ${top - 10} ${left + 8} ${top - 2} L${right - 8} ${bottom + 2} Q${right} ${bottom + 10} ${right} ${bottom}V20`,
          3,
          0,
        );
      }
    },
  ],
  [
    "Roman",
    ({ shape }) => {
      shape(
        "M8 17H38L76 65V35Q76 20 61 19V17H92V19Q81 20 81 35V86H75L26 26V66Q26 81 41 82V84H8V82Q21 81 21 66V26Q16 20 8 19Z",
        0,
      );
      shape("M36 34L68 74L37 23H28Z", 1);
    },
  ],
  [
    "Helix",
    ({ stroke }) => {
      stroke("M22 76V36C22 12 43 13 50 50S78 88 78 64V24", 13, 0);
      stroke("M22 76V63C22 51 31 47 40 44 M60 56C69 53 78 49 78 37V24", 8, 2);
    },
  ],
  [
    "Summit",
    ({ shape }) => {
      shape("M11 78V33L28 14L28 62Z M72 38L89 22V67L72 86Z", 2);
      shape("M31 14L69 52V86L31 48Z", 0);
      shape("M31 54L46 69L31 84Z M69 46L54 31L69 16Z", 1);
    },
  ],
  [
    "Orbit",
    ({ shape }) => {
      shape(
        "M16 70A40 40 0 0 1 34 13L69 60V15A40 40 0 0 1 66 87L31 40V85A40 40 0 0 1 16 70Z",
        0,
      );
      shape("M42 11Q52 9 61 12V38Z M58 89Q48 91 39 88V62Z", 2);
    },
  ],
  [
    "Ink",
    ({ shape }) => {
      shape(
        "M6 85Q20 58 19 22L39 12Q38 42 63 71Q70 40 68 24L90 13Q76 44 75 78L57 89Q36 65 29 38L25 76Z",
        0,
      );
      shape("M8 84Q26 56 26 31L19 22Q20 56 6 85Z", 1);
    },
  ],
  [
    "Offset",
    ({ shape }) => {
      shape(
        "M13 82V19H31L53 42L41 54L31 43V70Z M87 18V81H69L47 58L59 46L69 57V30Z",
        0,
      );
      shape("M41 54L53 42L59 46L47 58Z", 2);
    },
  ],
  [
    "Keel",
    ({ shape }) => {
      shape("M21 80V20L37 10L63 54V20L79 10V80L63 90L37 46V80L21 90Z", 0);
      shape("M21 20L37 10L79 80L63 90Z", 1);
      shape("M21 90V20L37 46V80Z M79 10V80L63 54V20Z", 2);
    },
  ],
];
const filter = document.querySelector("#filter"),
  finish = document.querySelector("#finish");
let solid = false,
  only = false;
const saved = new Set();
try {
  for (const id of JSON.parse(localStorage.nexusStudio || "[]"))
    if (marks[id]) saved.add(id);
} catch {
  /* Keep the shortlist in memory when storage is unavailable. */
}
function paint(canvas, draw) {
  canvas.width = canvas.height = canvas.className === "hero" ? 600 : 160;
  const ctx = canvas.getContext("2d");
  ctx.scale(canvas.width / 100, canvas.height / 100);
  const fills = [
    ["#fff", "#eee", "#b0b0b0"],
    ["#777", "#f4f4f4", "#999"],
    ["#fafafa", "#c4c4c4", "#666"],
  ].map((colors, i) => {
    const gradient = ctx.createLinearGradient(
      18,
      i === 2 ? 80 : 15,
      82,
      i === 2 ? 20 : 85,
    );
    colors.forEach((color, j) => gradient.addColorStop(j / 2, color));
    return solid ? "#fff" : gradient;
  });
  draw({
    shape(path, tone) {
      ctx.fillStyle = fills[tone];
      ctx.fill(new Path2D(path));
    },
    stroke(path, width, tone) {
      ctx.strokeStyle = fills[tone];
      ctx.lineCap = "round";
      ctx.lineWidth = width;
      ctx.stroke(new Path2D(path));
    },
  });
}
const cards = marks.map(([name, draw], id) => {
  const card = document
    .querySelector("template")
    .content.firstElementChild.cloneNode(true);
  card.querySelector("em").textContent = String(id + 1).padStart(2, "0");
  card.querySelector("b").textContent = name;
  const star = card.querySelector("button");
  star.setAttribute("aria-label", "Shortlist " + name);
  star.onclick = () => {
    if (saved.has(id)) saved.delete(id);
    else saved.add(id);
    try {
      localStorage.nexusStudio = JSON.stringify([...saved]);
    } catch {
      /* Keep the shortlist in memory when storage is unavailable. */
    }
    refresh();
  };
  document.querySelector("main").append(card);
  return { card, star, draw };
});
function refresh() {
  cards.forEach(({ card, star }, id) => {
    card.hidden = only && !saved.has(id);
    star.textContent = saved.has(id) ? "★" : "☆";
    star.setAttribute("aria-pressed", String(saved.has(id)));
  });
  filter.textContent = only ? "Show all" : "Shortlist (" + saved.size + ")";
  filter.setAttribute("aria-pressed", String(only));
  document.querySelector("#empty").hidden = !only || saved.size > 0;
}
function render() {
  cards.forEach(({ card, draw }) =>
    card.querySelectorAll("canvas").forEach((canvas) => paint(canvas, draw)),
  );
  finish.textContent = solid ? "View in silver" : "View in solid white";
  finish.setAttribute("aria-pressed", String(solid));
}
filter.onclick = () => {
  only = !only;
  refresh();
};
finish.onclick = () => {
  solid = !solid;
  render();
};
render();
refresh();
