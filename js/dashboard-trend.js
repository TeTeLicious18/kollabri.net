(function () {
  "use strict";

  const days = 30;
  const dayMs = 86400000;
  const metrics = { views: "Views", likes: "Likes", shares: "Shares", linkClicks: "Link clicks" };

  function utcDay(value) {
    return /^\d{4}-\d{2}-\d{2}$/.test(value || "") ? Date.parse(value + "T00:00:00Z") / dayMs : NaN;
  }

  function buildSeries(creators, metric, startOn = null) {
    const windowStart = utcDay(startOn);
    return creators.map(({ id, name, posts }) => {
      const values = Array.from({ length: days }, () => ({ value: null, posts: 0 }));
      for (const post of posts) {
        const published = utcDay(post.publishedOn);
        if (!Number.isInteger(published)) continue;
        const start = Number.isInteger(windowStart) ? windowStart : published;
        const observations = new Map();
        for (const reading of post.history || []) {
          const observed = utcDay(reading.observedOn);
          const day = observed - start;
          if (observed >= published && day >= -1 && day < days && Number.isSafeInteger(reading[metric]) &&
              (metric !== "linkClicks" || reading.hasLink)) {
            observations.set(day, reading[metric]);
          }
        }
        for (const [day, count] of observations) {
          if (day < 0 || !observations.has(day - 1)) continue;
          const point = values[day];
          point.value = (point.value ?? 0) + count - observations.get(day - 1);
          point.posts++;
        }
      }
      return { id, name, values };
    });
  }

  function axisBounds(values) {
    const min = values.reduce((lo, value) => Math.min(lo, value), 0);
    const max = values.reduce((hi, value) => Math.max(hi, value), 0);
    if (min === max) return { low: 0, high: 1, step: 1 };
    const approximate = (max - min) / 4;
    const scale = 10 ** Math.floor(Math.log10(approximate));
    const step = Math.max(1, ([1, 2, 5, 10].find((n) => n * scale >= approximate) || 10) * scale);
    return { low: Math.floor(min / step) * step, high: Math.ceil(max / step) * step, step };
  }

  function mount(section) {
    const { element } = window.MarketplaceUI;
    const byId = (id) => section.querySelector("#trend-" + id);
    const svg = byId("plot");
    const slider = byId("day");
    const choices = byId("choices");
    const period = byId("period");
    const buttons = Array.from(section.querySelectorAll("[data-metric]"));
    const signed = new Intl.NumberFormat("en", { signDisplay: "exceptZero" });
    const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
    const calendar = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
    const strokes = ["", "7 3", "2 3", "10 3 2 3"];
    let campaignId;
    let reportDate;
    let startOn;
    let creators = [];
    let selected = new Set();
    let metric = "views";
    let lines = [];
    let x;
    let y;
    let marker;
    let guide;
    let plotWidth;
    let inspectedDay = 0;

    function dateAt(day) {
      return new Date((utcDay(startOn) + day) * dayMs);
    }

    function dayLabel(day) {
      return startOn ? calendar.format(dateAt(day)) : "Day " + (day + 1);
    }

    function svgElement(tag, attrs, content) {
      const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
      Object.entries(attrs).forEach(([name, value]) => node.setAttribute(name, String(value)));
      if (content != null) node.textContent = content;
      return node;
    }

    function color(id) {
      return creators.findIndex((creator) => creator.id === id) % 8;
    }

    function inspect(day) {
      if (!x || byId("chart").hidden) return;
      inspectedDay = day;
      slider.value = String(day + 1);
      slider.setAttribute("aria-valuetext", dayLabel(day));
      byId("day-label").textContent = dayLabel(day);
      guide.setAttribute("x1", x(day));
      guide.setAttribute("x2", x(day));
      const dots = [];
      const values = lines.map(({ id, name, values }) => {
        const { value, posts } = values[day];
        if (value !== null) dots.push(svgElement("circle", { cx: x(day), cy: y(value), r: 5, "data-tone": color(id) }));
        const row = element("li");
        row.dataset.tone = color(id);
        const amount = element("strong", "", value === null ? "Not reported" : signed.format(value));
        row.append(element("span", "", name), amount,
          element("small", "", value === null ? "" : `${posts} ${posts === 1 ? "post" : "posts"} compared`));
        return row;
      });
      marker.replaceChildren(...dots);
      byId("readings").replaceChildren(...values);
    }

    function draw() {
      const width = svg.clientWidth;
      if (byId("chart").hidden || !width) return;
      const height = width < 540 ? 198 : 254;
      const left = 52, right = width - 22, top = 14, bottom = height - 34;
      const vals = lines.flatMap(({ values }) => values.map(({ value }) => value).filter((value) => value !== null));
      const { low, high, step } = axisBounds(vals);
      plotWidth = width;
      x = (day) => left + (right - left) * day / (days - 1);
      y = (value) => bottom - (bottom - top) * (value - low) / (high - low);
      svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
      svg.setAttribute("height", height);
      svg.setAttribute("aria-label", `${metrics[metric]}: daily change across selected creators`);
      const parts = [];
      for (let value = low; value <= high; value += step) {
        const pos = y(value);
        parts.push(svgElement("line", { x1: left, y1: pos, x2: right, y2: pos,
          class: value === 0 ? "trend-grid trend-zero" : "trend-grid" }));
        parts.push(svgElement("text", { x: left - 9, y: pos + 4, "text-anchor": "end" },
          value > 0 ? "+" + compact.format(value) : compact.format(value)));
      }
      (width < 540 ? [0, 9, 19, 29] : [0, 4, 9, 14, 19, 24, 29]).forEach((day) => {
        parts.push(svgElement("text", { x: x(day), y: height - 10, "text-anchor": "middle" }, dayLabel(day)));
      });
      guide = svgElement("line", { y1: top, y2: bottom, class: "trend-guide" });
      parts.push(guide);
      lines.forEach(({ id, values }) => {
        const group = svgElement("g", { class: "trend-series", "data-tone": color(id) });
        let d = "";
        let continuation = false;
        values.forEach(({ value }, day) => {
          if (value === null) { continuation = false; return; }
          d += `${continuation ? "L" : "M"}${x(day)} ${y(value)} `;
          continuation = true;
          group.append(svgElement("circle", { cx: x(day), cy: y(value), r: 2.4 }));
        });
        if (d) {
          const dash = strokes[Math.floor(creators.findIndex((creator) => creator.id === id) / 8) % strokes.length];
          const path = svgElement("path", { d, "stroke-dasharray": dash || "none" });
          group.prepend(path);
          parts.push(group);
        }
      });
      marker = svgElement("g", { class: "trend-marker" });
      parts.push(marker);
      svg.replaceChildren(...parts);
      inspect(inspectedDay);
    }

    function render() {
      startOn = period.value === "recent" && Number.isInteger(utcDay(reportDate))
        ? new Date((utcDay(reportDate) - days + 1) * dayMs).toISOString().slice(0, 10) : null;
      byId("method").textContent = (startOn
        ? "Compare creators on the same calendar dates, from " + dayLabel(0) + " to " + dayLabel(days - 1) + " (UTC)."
        : "Day 1 is the publication date for each post.") +
        " Daily change compares consecutive readings for the same post; missing days stay blank.";
      lines = buildSeries(creators.filter(({ id }) => selected.has(id)), metric, startOn);
      const last = lines.reduce((max, { values }) => Math.max(max, values.findLastIndex(({ value }) => value !== null)), -1);
      const empty = byId("empty");
      const showChart = last >= 0;
      empty.hidden = showChart;
      byId("chart").hidden = !showChart;
      if (showChart) {
        inspectedDay = last;
        draw();
      } else {
        empty.textContent = !creators.length ? "No accepted creators for this campaign."
          : !lines.length ? "Select at least one creator to show the trend."
          : (metric === "linkClicks" && !creators.some(({ id, posts }) => selected.has(id) &&
              posts.some((post) => post.hasLink || post.history?.some((reading) => reading.hasLink))))
            ? "No linked posts are recorded for the selected creators."
            : "Record consecutive daily readings for this metric to see the trend in this period.";
        svg.replaceChildren();
        byId("readings").replaceChildren();
      }
      byId("select-all").disabled = selected.size === creators.length;
      byId("clear").disabled = !selected.size;
    }

    function setAll(enabled) {
      selected = new Set(enabled ? creators.map(({ id }) => id) : []);
      choices.querySelectorAll("input").forEach((input) => { input.checked = enabled; });
      render();
    }

    function update(id, data, asOf) {
      if (campaignId !== id) selected = new Set(data.map((creator) => creator.id));
      else selected = new Set(data.filter((creator) => selected.has(creator.id)).map((creator) => creator.id));
      campaignId = id;
      creators = data;
      reportDate = asOf;
      byId("creators").hidden = !data.length;
      choices.replaceChildren(...data.map(({ id: creatorId, name }) => {
        const label = element("label", "trend-choice");
        label.dataset.tone = color(creatorId);
        const input = element("input");
        input.type = "checkbox";
        input.checked = selected.has(creatorId);
        input.addEventListener("change", () => {
          if (input.checked) selected.add(creatorId);
          else selected.delete(creatorId);
          render();
        });
        label.append(input, element("span", "", name));
        return label;
      }));
      render();
    }

    function inspectAtPointer(event) {
      if (!x) return;
      const rect = svg.getBoundingClientRect();
      const position = (event.clientX - rect.left) / rect.width * plotWidth;
      const day = Math.round((position - x(0)) / (x(days - 1) - x(0)) * (days - 1));
      const next = Math.max(0, Math.min(days - 1, day));
      if (next !== inspectedDay) inspect(next);
    }

    buttons.forEach((button) => button.addEventListener("click", () => {
      metric = button.dataset.metric;
      buttons.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
      render();
    }));
    byId("select-all").addEventListener("click", () => setAll(true));
    byId("clear").addEventListener("click", () => setAll(false));
    period.addEventListener("change", render);
    slider.addEventListener("input", () => inspect(Number(slider.value) - 1));
    svg.addEventListener("pointermove", (event) => { if (event.pointerType === "mouse") inspectAtPointer(event); });
    svg.addEventListener("click", inspectAtPointer);
    new ResizeObserver(() => {
      if (svg.clientWidth && svg.clientWidth !== plotWidth) draw();
    }).observe(svg);
    return { update };
  }

  window.KollabriDashboardTrend = { buildSeries, mount };
})();
