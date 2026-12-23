import { useEffect, useRef, memo } from "react";
export default memo(function Landscape() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    let seed = 184;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    const sky = c.createLinearGradient(0, 0, 0, 440);
    ["#253d72", "#487cca", "#84bcfc", "#c3dfff", "#6d91c5"].forEach((s, i) =>
      sky.addColorStop(i / 4, s),
    );
    c.fillStyle = sky;
    c.fillRect(0, 0, 2200, 440);
    const glow = c.createRadialGradient(1570, 185, 40, 1570, 185, 400);
    glow.addColorStop(0, "#d3edff");
    glow.addColorStop(1, "#98ccff00");
    c.fillStyle = glow;
    c.fillRect(0, 0, 2200, 440);
    c.fillStyle = "#f0faff";
    c.beginPath();
    c.arc(1570, 184, 75, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 250; i++) {
      c.fillStyle = "rgba(199,226,255,0.08)";
      c.fillRect(rand() * 2200, rand() * 220, rand() * 280, rand() * 4);
    }
    function pine(x: number, y: number, h: number) {
      c.fillRect(x, y - h, 1, h);
      for (let i = 1; i < 30; i++) {
        const w = ((h * i) / 185) * (0.4 + rand() * 0.6);
        c.beginPath();
        c.moveTo(x, y - h + (h * i) / 32 - 5);
        c.lineTo(x - w, y - h + (h * i) / 30);
        c.lineTo(x + w, y - h + (h * i) / 30 + rand() * 3);
        c.fill();
      }
    }
    [
      "#719ed6",
      "#537bb5",
      "#395f94",
      "#294573",
      "#1e3356",
      "#152540",
      "#0e182c",
    ].forEach((color, i) => {
      const heights = [
        [250, 230, 160, 215, 140, 196, 225, 178, 205, 162, 125, 180],
        [160, 180, 230, 170, 200, 175, 225, 248, 220, 202, 149, 140],
        [210, 200, 180, 230, 250, 226, 258, 284, 245, 219, 189, 166],
        [200, 250, 230, 210, 195, 227, 291, 311, 295, 262, 214, 195],
        [210, 230, 275, 265, 242, 296, 336, 360, 320, 302, 249, 235],
        [305, 330, 320, 300, 270, 306, 357, 397, 374, 336, 303, 258],
        [380, 350, 340, 325, 359, 373, 409, 445, 437, 396, 361, 292],
      ][i];
      c.fillStyle = color;
      let noise = 0;
      for (let x = 0; x < 2200; x++) {
        const k = Math.floor(x / 200);
        noise = noise * 0.982 + (rand() - 0.5) * 4;
        const y =
          heights[k] +
          ((heights[k + 1] - heights[k]) * (x % 200)) / 200 +
          noise +
          Math.sin(x / 31 + i) * 6 +
          Math.sin(x / 9) * 2;
        c.fillRect(x, y, 1, 450);
        if (i > 3 && rand() < 0.48)
          pine(x, y + 4, rand() ** 3 * (i - 3) ** 2 * 5 + 6);
        if (i === 6 && x > 1960 && rand() < 0.04)
          pine(x, y + 12, rand() * 155 + 40);
      }
    });
    c.strokeStyle = "#192e50";
    c.lineWidth = 2;
    for (const [x, y, w] of [
      [1350, 122, 12],
      [1405, 98, 8],
      [1388, 143, 7],
      [1810, 110, 9],
      [1843, 94, 5],
    ]) {
      c.beginPath();
      c.moveTo(x - w, y - 4);
      c.quadraticCurveTo(x - 3, y - 4, x, y + 2);
      c.quadraticCurveTo(x + 2, y - 3, x + w, y - 6);
      c.stroke();
    }
    const data = c.getImageData(0, 0, 2200, 440);
    for (let i = 0; i < data.data.length; i += 4) {
      const n = (rand() - 0.5) * 24;
      for (let j = 0; j < 3; j++) data.data[i + j] += n;
    }
    c.putImageData(data, 0, 0);
  }, []);
  return <canvas aria-hidden ref={ref} width="2200" height="440" />;
});
