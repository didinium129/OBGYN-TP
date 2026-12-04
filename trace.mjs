const maxFileSize = 5 * 1024 * 1024;
const expectedHeader = "seconds,fhr_bpm,toco";

export function parseTraceCsv(csv) {
  const [header, ...lines] = csv.trim().replace(/^\uFEFF/, "").split(/\r?\n/);
  if (header.split(",").map(cell => cell.trim().toLowerCase()).join(",") !== expectedHeader) {
    throw new Error(`Use the header ${expectedHeader}.`);
  }
  const samples = [];

  for (const [index, line] of lines.entries()) {
    if (!line.trim()) continue;
    const cells = line.split(",").map(cell => cell.trim());
    const [second, fhr, toco] = cells;
    const timestamp = Number(second);
    const heartRate = fhr === "" ? null : Number(fhr);
    const pressure = toco === "" ? null : Number(toco);
    if (cells.length !== 3 || !second || !Number.isFinite(timestamp) || timestamp < 0 || timestamp > 86400
        || (samples.length && timestamp <= samples.at(-1).time)
        || (heartRate !== null && (!Number.isFinite(heartRate) || heartRate < 0 || heartRate > 300))
        || (pressure !== null && (!Number.isFinite(pressure) || pressure < 0 || pressure > 100))) {
      throw new Error(`Check row ${index + 2}. Times must increase. Use FHR 0–300 bpm and TOCO 0–100 relative units.`);
    }
    samples.push({ time: timestamp, fhr: heartRate || null, toco: pressure });
    if (samples.length > 100000) throw new Error("Choose a recording with at most 100,000 samples.");
  }
  if (samples.length < 2 || !samples.some(sample => sample.fhr != null || sample.toco != null)) {
    throw new Error("Enter at least two timed samples with data in at least one channel.");
  }
  return samples;
}

function practiceStrip(late) {
  const contractions = [68, 244, 428, 613, 813, 1005, 1140];
  const pulse = (t, start, duration) => t >= start && t < start + duration ? Math.sin(Math.PI * (t - start) / duration) ** 2 : 0;
  return Array.from({ length: 1201 }, (_, time) => {
    const toco = 11 + 64 * contractions.reduce((sum, start) => sum + pulse(time, start, 64), 0);
    const rateChange = late
      ? -39 * contractions.reduce((sum, start) => sum + pulse(time, start + 27, 79), 0)
      : 26 * (pulse(time, 164, 58) + pulse(time, 514, 57) + pulse(time, 986, 53));
    const fhr = 141 + 1.8 * Math.sin(time * .09) + 3 * Math.sin(time * .37) + 1.7 * Math.sin(time * 1.41) + rateChange;
    return { time, fhr: Math.round(fhr), toco: Math.round(toco) };
  });
}

const timeText = time => {
  const seconds = Math.round(time);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

function lowerBound(samples, time) {
  let low = 0;
  let high = samples.length;
  while (low < high) {
    const midpoint = (low + high) >>> 1;
    if (samples[midpoint].time < time) low = midpoint + 1;
    else high = midpoint;
  }
  return low;
}

const plot = { left: 39, right: 14, fhrTop: 24, fhrEnd: 133, tocoTop: 164, tocoEnd: 252 };
const plotColors = {
  labels: "#dce0f6", grid: "#41486a", fhr: "#f5a9df", toco: "#65ded5",
  mark: "#f2bf7733", markStart: "#f2bf77", cursor: "#f5f4fc"
};

function paintTrace(canvas, samples, start, end, cursor, marks, pendingStart, fhrBounds) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const pixelWidth = Math.round(width * scale);
  const pixelHeight = Math.round(height * scale);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const right = width - plot.right;
  const span = right - plot.left;
  const x = time => plot.left + (time - start) / (end - start) * span;
  const y = (value, min, max, top, bottom) => bottom - (value - min) / (max - min) * (bottom - top);

  function grid(title, min, max, first, last) {
    ctx.fillStyle = plotColors.labels;
    ctx.textAlign = "left";
    ctx.font = "600 12px system-ui";
    ctx.fillText(title, plot.left, first - 8);
    ctx.textAlign = "right";
    ctx.font = "11px system-ui";
    for (let i = 0; i <= 4; i++) {
      const value = min + (max - min) * i / 4;
      const row = y(value, min, max, first, last);
      ctx.fillText(String(Math.round(value)), plot.left - 6, row + 3);
      ctx.fillStyle = plotColors.grid;
      ctx.fillRect(plot.left, row, span, 1);
      ctx.fillStyle = plotColors.labels;
    }
  }

  grid("FHR (bpm)", fhrBounds.min, fhrBounds.max, plot.fhrTop, plot.fhrEnd);
  grid("TOCO (relative units)", 0, 100, plot.tocoTop, plot.tocoEnd);
  ctx.font = "11px system-ui";
  ctx.textAlign = "center";
  for (let i = 0; i <= 4; i++) {
    const time = start + (end - start) * i / 4;
    const column = x(time);
    ctx.fillStyle = plotColors.grid;
    ctx.fillRect(column, plot.fhrTop, 1, plot.fhrEnd - plot.fhrTop);
    ctx.fillRect(column, plot.tocoTop, 1, plot.tocoEnd - plot.tocoTop);
    ctx.fillStyle = plotColors.labels;
    ctx.fillText(timeText(time), column, plot.tocoEnd + 19);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(plot.left, plot.fhrTop, span, plot.tocoEnd - plot.fhrTop + 1);
  ctx.clip();
  ctx.fillStyle = plotColors.mark;
  for (const mark of marks) {
    ctx.fillRect(x(mark.start), plot.fhrTop, x(mark.end) - x(mark.start), plot.tocoEnd - plot.fhrTop);
  }
  const visible = samples.slice(Math.max(0, lowerBound(samples, start) - 1), lowerBound(samples, end) + 1);
  function draw(channel, color, min, max, top, bottom) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let previous = null;
    for (const point of visible) {
      const value = point[channel];
      if (value == null) {
        previous = null;
        continue;
      }
      const px = x(point.time);
      const py = y(value, min, max, top, bottom);
      if (previous == null || point.time - previous > 5) {
        ctx.fillRect(px - .75, py - .75, 1.5, 1.5);
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
      previous = point.time;
    }
    ctx.stroke();
  }
  draw("fhr", plotColors.fhr, fhrBounds.min, fhrBounds.max, plot.fhrTop, plot.fhrEnd);
  draw("toco", plotColors.toco, 0, 100, plot.tocoTop, plot.tocoEnd);
  if (pendingStart != null) {
    ctx.fillStyle = plotColors.markStart;
    ctx.fillRect(x(pendingStart), plot.fhrTop, 2, plot.tocoEnd - plot.fhrTop);
  }
  ctx.fillStyle = plotColors.cursor;
  ctx.fillRect(x(cursor), plot.fhrTop, 1.5, plot.tocoEnd - plot.fhrTop);
  ctx.restore();
}

export const tracePanel = `<details class="panel trace-panel" id="fetal-trace" open>
  <summary>FHR and TOCO strip</summary>
  <div class="actions trace-examples" role="group" aria-label="Practice examples">
    <button type="button" class="button" data-practice="nst">NST example</button>
    <button type="button" class="button" data-practice="late" aria-label="Late decelerations example">Late decels</button>
  </div>
  <p class="trace-source" id="trace-source" role="status"></p>
  <canvas id="trace-canvas" role="img" aria-label="Fetal heart rate and external TOCO on the same time axis. Use the time cursor to read samples."></canvas>
  <div class="trace-controls">
    <label class="field" for="trace-window"><span>Displayed window</span><select id="trace-window">
      <option value="60">1 minute</option><option value="120">2 minutes</option><option value="300">5 minutes</option><option value="600" selected>10 minutes</option><option value="all">Full recording</option>
    </select></label>
    <label class="field" for="trace-cursor"><span>Time cursor</span><input id="trace-cursor" type="range" min="0" max="1200" step=".1"></label>
  </div>
  <p class="trace-readout" id="trace-readout"></p>
  <div class="actions trace-step" role="group" aria-label="Adjust the time cursor">
    <button type="button" class="button" data-cursor-step="-5" aria-label="Move cursor back five seconds">−5 s</button>
    <button type="button" class="button" data-cursor-step="5" aria-label="Move cursor forward five seconds">+5 s</button>
  </div>
  <div class="actions">
    <button type="button" class="button" id="trace-mark">Mark contraction start</button>
    <button type="button" class="button" id="trace-undo" disabled>Undo mark</button>
  </div>
  <p class="field-note" id="trace-count"></p>
  <p class="field-note" id="trace-mark-status" role="status"></p>
  <details class="trace-csv">
    <summary>Load a recording (CSV)</summary>
    <label class="field trace-upload" for="trace-file"><span>Select a CSV file</span>
      <input id="trace-file" type="file" accept=".csv,text/csv" aria-describedby="trace-format"></label>
    <p class="field-note" id="trace-format">Use <code>seconds,fhr_bpm,toco</code> columns with no patient identifiers. Leave missing readings blank. TOCO uses 0–100 relative units.</p>
    <p class="trace-error" id="trace-error" role="alert" hidden></p>
  </details>
</details>`;

export function bindTracePanel(panel) {
  const get = id => panel.querySelector("#trace-" + id);
  const canvas = get("canvas");
  const file = get("file");
  const cursor = get("cursor");
  const windowSelect = get("window");
  const markButton = get("mark");
  const undo = get("undo");
  let samples = [];
  let fhrBounds;
  let visibleStart;
  let visibleEnd;
  let pendingStart = null;
  let marks = [];
  let revision = 0;

  function draw() {
    if (!samples.length) return;
    const time = Number(cursor.value);
    const first = samples[0].time;
    const last = samples.at(-1).time;
    const length = windowSelect.value === "all" ? last - first : Math.min(last - first, Number(windowSelect.value));
    visibleStart = Math.max(first, Math.min(time - length / 2, last - length));
    visibleEnd = visibleStart + length;

    const index = lowerBound(samples, time);
    const future = samples[index] ?? samples.at(-1);
    const past = samples[Math.max(0, index - 1)];
    const nearest = time - past.time <= future.time - time ? past : future;
    const readout = Math.abs(nearest.time - time) > 2.5
      ? `${timeText(time)} · No nearby sample`
      : `${timeText(nearest.time)} · FHR ${nearest.fhr == null ? "missing" : nearest.fhr + " bpm"} · TOCO ${nearest.toco ?? "missing"}`;
    get("readout").textContent = readout;
    cursor.setAttribute("aria-valuetext", readout);

    const from = time - 600;
    const count = marks.filter(mark => mark.start >= from && mark.start < time).length;
    get("count").textContent = from >= first
      ? `${count} marked contraction${count === 1 ? "" : "s"} in the 10 minutes ending at the cursor.`
      : "Move the cursor at least 10 minutes from the first sample for a full-window mark count.";
    markButton.textContent = pendingStart == null ? "Mark contraction start" : "Mark contraction end";
    undo.disabled = !marks.length && pendingStart == null;
    paintTrace(canvas, samples, visibleStart, visibleEnd, time, marks, pendingStart, fhrBounds);
  }

  function load(points, title) {
    samples = points;
    marks = [];
    pendingStart = null;
    get("mark-status").textContent = "";
    get("error").hidden = true;
    get("source").textContent = title;
    fhrBounds = points.reduce((bounds, point) => ({
      min: point.fhr == null ? bounds.min : Math.min(bounds.min, Math.floor(point.fhr / 20) * 20),
      max: point.fhr == null ? bounds.max : Math.max(bounds.max, Math.ceil(point.fhr / 20) * 20)
    }), { min: 60, max: 220 });
    cursor.min = points[0].time;
    cursor.max = points.at(-1).time;
    cursor.value = points[0].time;
    draw();
  }

  function loadPractice(kind = "nst") {
    revision++;
    file.value = "";
    const late = kind === "late";
    load(practiceStrip(late), late ? "Practice: late decelerations · Synthetic tracing" : "Practice: antepartum NST · Synthetic tracing");
  }

  for (const button of panel.querySelectorAll("[data-practice]")) {
    button.addEventListener("click", () => loadPractice(button.dataset.practice));
  }
  file.addEventListener("change", async () => {
    const picked = file.files[0];
    if (!picked) return;
    const token = ++revision;
    try {
      if (picked.size > maxFileSize) throw new Error("Choose a CSV recording under 5 MB.");
      const points = parseTraceCsv(await picked.text());
      if (token === revision) load(points, "CSV recording · Displayed in this tab");
    } catch (error) {
      if (token !== revision) return;
      get("error").textContent = error.message + " The previous strip is still displayed.";
      get("error").hidden = false;
    }
  });
  cursor.addEventListener("input", draw);
  windowSelect.addEventListener("change", draw);
  for (const button of panel.querySelectorAll("[data-cursor-step]")) {
    button.addEventListener("click", () => {
      cursor.value = Number(cursor.value) + Number(button.dataset.cursorStep);
      draw();
    });
  }
  canvas.addEventListener("click", event => {
    const { left, width } = canvas.getBoundingClientRect();
    const fraction = (event.clientX - left - plot.left) / (width - plot.left - plot.right);
    cursor.value = visibleStart + (visibleEnd - visibleStart) * Math.min(1, Math.max(0, fraction));
    draw();
  });
  markButton.addEventListener("click", () => {
    const time = Number(cursor.value);
    const status = get("mark-status");
    if (pendingStart == null) {
      pendingStart = time;
      status.textContent = `Start marked at ${timeText(time)}. Move the cursor to the end.`;
    } else if (time <= pendingStart) {
      status.textContent = "Move the cursor after the marked start.";
    } else if (marks.some(mark => pendingStart < mark.end && time > mark.start)) {
      status.textContent = "This would overlap an existing mark. Adjust the cursor or undo the start.";
    } else {
      marks.push({ start: pendingStart, end: time });
      status.textContent = `Marked from ${timeText(pendingStart)} to ${timeText(time)} (${Math.round(time - pendingStart)} seconds).`;
      pendingStart = null;
    }
    draw();
  });
  undo.addEventListener("click", () => {
    if (pendingStart == null) marks.pop();
    pendingStart = null;
    get("mark-status").textContent = "Mark removed.";
    draw();
  });
  panel.addEventListener("toggle", draw);
  new ResizeObserver(draw).observe(canvas);
  loadPractice();
  return loadPractice;
}
