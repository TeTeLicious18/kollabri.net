(function () {
  "use strict";

  const MAX_TOTAL_MINOR = 100000000;
  const MAX_SPOTS = 100;
  const platformNames = {
    instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok", facebook: "Facebook"
  };
  const currencies = new Map();
  const calendarFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function showError(node, message) {
    node.textContent = message || "";
    node.hidden = !message;
  }

  async function request(path, { method = "GET", body, signal } = {}) {
    const options = { method, signal, cache: "no-store", credentials: "same-origin" };
    if (body !== undefined) {
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(body);
    }
    const response = await fetch("/api" + path, options);
    if (!response.ok) {
      const data = response.headers.get("Content-Type")?.includes("json") ? await response.json() : null;
      const error = new Error(data?.error || (response.status === 401 ? "Log in to continue."
        : "The request failed (HTTP " + response.status + ")."));
      error.status = response.status;
      error.data = data;
      throw error;
    }
    if (response.status === 204) return null;
    return response.json();
  }

  function money(minor, currency) {
    if (!currencies.has(currency)) {
      currencies.set(currency, new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "code" }));
    }
    return currencies.get(currency).format(minor / 100);
  }

  function parseMoney(value) {
    const match = /^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(value.trim());
    return match ? Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0")) : NaN;
  }

  function perSpot(totalMinor, spotCount, currency) {
    return (totalMinor % spotCount ? "~" : "") + money(totalMinor / spotCount, currency);
  }

  function validTerms(totalMinor, spotCount, allowZero = false) {
    return Number.isSafeInteger(totalMinor) && Number.isInteger(spotCount)
      && spotCount >= 1 && spotCount <= MAX_SPOTS
      && (allowZero ? totalMinor >= 0 : totalMinor >= spotCount) && totalMinor <= MAX_TOTAL_MINOR;
  }

  function calendarDate(value) {
    return calendarFormat.format(new Date(value + "T00:00:00Z"));
  }

  function listingPeriod({ startDate, endDate }) {
    return startDate && endDate ? calendarDate(startDate) + " \u2013 " + calendarDate(endDate) : "";
  }

  function terms(totalMinor, spotCount, currency) {
    const group = element("dl", "marketplace-terms");
    [["Total", money(totalMinor, currency)], ["Spots", spotCount], ["Per spot", perSpot(totalMinor, spotCount, currency)]]
      .forEach(([label, value]) => {
        const stat = element("div");
        stat.append(element("dt", "", label), element("dd", "", value));
        group.append(stat);
      });
    return group;
  }

  function openChat(id) {
    return "/messages?view=negotiations&negotiation=" + encodeURIComponent(id);
  }

  function offerEditor(container, baseline, { label, submit }) {
    const form = element("form", "marketplace-offer-form");
    form.innerHTML = `
      <fieldset>
        <label class="field">
          <span>Offer total <span data-currency></span></span>
          <input name="amount" type="text" inputmode="decimal" maxlength="10" required>
        </label>
        <label class="field">
          <span>Adjust total</span>
          <input name="amountSlider" type="range" min="1" step="1">
        </label>
        <div class="marketplace-offer-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-change="-10">-10%</button>
          <button type="button" class="btn btn-secondary btn-sm" data-change="10">+10%</button>
          <button type="button" class="btn btn-secondary btn-sm" data-reset>Reset terms</button>
        </div>
        <label class="field">
          <span>Number of spots</span>
          <input name="spotCount" type="number" min="1" max="100" step="1" required>
        </label>
        <div class="marketplace-offer-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-spots="-1">Remove a spot</button>
          <button type="button" class="btn btn-secondary btn-sm" data-spots="1">Add a spot</button>
        </div>
        <div data-terms></div>
        <output class="field-hint" data-difference></output>
        <label class="field">
          <span>Note to your partner (optional)</span>
          <textarea name="note" maxlength="500" rows="2" placeholder="Explain the change or suggest a timeline"></textarea>
        </label>
        <p class="marketplace-error" role="alert" hidden></p>
        <button type="submit" class="btn btn-primary btn-sm"></button>
      </fieldset>`;
    const fields = form.elements;
    const amount = fields.namedItem("amount");
    const slider = fields.namedItem("amountSlider");
    const spots = fields.namedItem("spotCount");
    const fieldset = form.querySelector("fieldset");
    const error = form.querySelector("[role=alert]");
    const currency = baseline.currency;
    const allowZero = baseline.compensationType === "barter";
    const startingMax = Math.min(MAX_TOTAL_MINOR, Math.max(20000, (baseline.totalMinor || 10000) * 2));
    slider.min = allowZero ? "0" : "1";
    form.querySelector("[data-currency]").textContent = "(" + currency + (allowZero ? " · 0 allowed for barter" : "") + ")";
    form.querySelector("[type=submit]").textContent = label;

    function setAmount(totalMinor) {
      amount.value = (totalMinor / 100).toFixed(2);
    }

    function preview() {
      const total = parseMoney(amount.value);
      const count = Number(spots.value);
      const summary = form.querySelector("[data-terms]");
      const difference = form.querySelector("[data-difference]");
      if (Number.isSafeInteger(total) && total >= (allowZero ? 0 : 1) && total <= MAX_TOTAL_MINOR) {
        slider.max = String(Math.max(Number(slider.max), total));
        slider.value = String(total);
      }
      slider.setAttribute("aria-valuetext", money(Number(slider.value), currency));
      if (!validTerms(total, count, allowZero)) {
        summary.replaceChildren();
        difference.textContent = "Enter a valid total for 1-100 spots.";
        return;
      }
      summary.replaceChildren(terms(total, count, currency));
      const delta = total - baseline.totalMinor;
      const spotDelta = count - baseline.spotCount;
      difference.textContent = !delta && !spotDelta ? "Same as the starting terms."
        : "Change: " + (delta > 0 ? "+" : "") + money(delta, currency)
          + " / " + (spotDelta > 0 ? "+" : "") + spotDelta + (Math.abs(spotDelta) === 1 ? " spot" : " spots");
    }

    function reset() {
      slider.max = String(startingMax);
      setAmount(baseline.totalMinor);
      spots.value = baseline.spotCount;
      preview();
    }

    slider.addEventListener("input", () => {
      setAmount(Number(slider.value));
      preview();
    });
    amount.addEventListener("input", preview);
    spots.addEventListener("input", preview);
    form.querySelector("[data-reset]").addEventListener("click", reset);
    form.querySelectorAll("[data-change]").forEach((button) => button.addEventListener("click", () => {
      const total = parseMoney(amount.value);
      if (!Number.isSafeInteger(total) || total < 1 || total > MAX_TOTAL_MINOR) {
        showError(error, "Enter a valid total before adjusting it.");
        return;
      }
      setAmount(Math.min(MAX_TOTAL_MINOR, Math.max(Number(spots.value) || 1,
        Math.round(total * (1 + Number(button.dataset.change) / 100)))));
      showError(error, "");
      preview();
    }));
    form.querySelectorAll("[data-spots]").forEach((button) => button.addEventListener("click", () => {
      spots.value = Math.max(1, Math.min(MAX_SPOTS, (Math.trunc(Number(spots.value)) || 1) + Number(button.dataset.spots)));
      preview();
    }));
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (fieldset.disabled) return;
      const totalMinor = parseMoney(amount.value);
      const spotCount = Number(spots.value);
      if (!validTerms(totalMinor, spotCount, allowZero)) {
        showError(error, "Enter at least 0.01 per spot (or 0.00 for barter) and at most 1,000,000 total, using up to two decimal places.");
        return;
      }
      showError(error, "");
      fieldset.disabled = true;
      try {
        await submit({ totalMinor, spotCount, note: fields.namedItem("note").value.trim() });
      } catch (err) {
        showError(error, err.message);
      } finally {
        fieldset.disabled = false;
      }
    });
    reset();
    container.replaceChildren(form);
    return amount;
  }

  window.MarketplaceUI = {
    element, showError, request, money, parseMoney, perSpot, validTerms, calendarDate, listingPeriod,
    terms, offerEditor, openChat, platformNames
  };
})();
