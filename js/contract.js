(function () {
  "use strict";

  const { element, request, showError, parseMoney, validTerms, platformNames } = window.MarketplaceUI;
  const growth = window.KollabriGrowth;
  const byId = (id) => document.getElementById(id);
  const id = new URLSearchParams(window.location.search).get("negotiation");
  const form = byId("contract-form");
  const preview = byId("contract-preview");
  const documentBody = byId("contract-document");
  const status = byId("contract-status");
  const loadError = byId("contract-load-error");
  const license = byId("contract-license");
  const fields = form.elements;
  const vatTerms = {
    included: "Suma include TVA.",
    excluded: "La această sumă se adaugă TVA potrivit legii.",
    "not-applicable": "TVA nu se aplică acestei operațiuni, conform regimului fiscal aplicabil."
  };
  const dateFormat = new Intl.DateTimeFormat("ro-RO", { dateStyle: "long", timeZone: "UTC" });
  let quote;
  let amount;

  function formatDate(value) {
    return dateFormat.format(new Date(value + "T00:00:00Z"));
  }

  function agreedDeadline() {
    return quote.listing.endDate || quote.collaboration?.dueDate;
  }

  function agreedPeriod({ startDate, endDate }) {
    return startDate && endDate ? formatDate(startDate) + " – " + formatDate(endDate) : "";
  }

  function quantity(value, singular, plural) {
    const number = Number(value);
    return number === 1 ? "1 " + singular : number + (number >= 20 ? " de " : " ") + plural;
  }

  function fillParty(role, profileName) {
    const copy = byId("contract-party-fields").content.cloneNode(true);
    if (profileName) copy.querySelector('[name="legalName"]').placeholder = profileName;
    copy.querySelectorAll("[name]").forEach((input) => { input.name = role + "-" + input.name; });
    byId("contract-" + role).append(copy);
  }

  const taxId = (value) => value.replace(/\s/g, "").toUpperCase();

  function party(data, role, type) {
    const get = (field) => data[role + "-" + field];
    return {
      name: get("legalName"), type, taxId: taxId(get("taxId")),
      address: get("address"), signer: get("signer"), capacity: get("capacity")
    };
  }

  function article(title, ...paragraphs) {
    const section = element("section");
    section.append(element("h2", "", title), ...paragraphs.map((text) => element("p", "", text)));
    return section;
  }

  function signature(label, person) {
    const block = element("div");
    block.append(element("h3", "", label), element("p", "", person.name + "\n" + person.signer + " · " + person.capacity),
      element("p", "", "Data: __________________"),
      element("p", "", "Semnătura: __________________________"));
    return block;
  }

  function generate(data, licenseMinor) {
    const [brandType, creatorType] = data.partyTypes.split("-");
    const brand = party(data, "brand", brandType);
    const creator = party(data, "creator", creatorType);
    const describe = (p) => p.name + " (" + p.type + "), CUI/CIF " + p.taxId + ", cu sediul în România la "
      + p.address + ", reprezentat(ă) la semnare de " + p.signer + ", în calitate de " + p.capacity + ".";
    const dueDate = formatDate(agreedDeadline() || data.dueDate);
    const period = agreedPeriod(quote.listing);
    const rights = data.reuse === "organic"
      ? "După plata integrală, Prestatorul acordă Beneficiarului o licență neexclusivă de reproducere integrală și comunicare către public a materialelor finale aprobate, prin publicare organică. Licența este valabilă "
        + quantity(data.licenseMonths, "lună", "luni") + " de la plata integrală. Teritoriul agreat: " + data.territory
        + ". Canalele autorizate: " + data.channels + ". Remunerația licenței este " + amount(licenseMinor)
        + ", inclusă în prețul agreat, cu același regim TVA. Nu sunt permise adaptările, sublicențierea, reclamele plătite sau accesul publicitar la contul Prestatorului. La expirarea licenței, Beneficiarul încetează utilizarea și retrage materialele publicate în temeiul acesteia de pe canalele pe care le controlează."
      : "Beneficiarul poate examina materialele pentru recepție. Contractul nu acordă Beneficiarului drepturi de publicare, republicare, adaptare sau exploatare publicitară a materialelor.";
    const signatures = element("div", "contract-signatures");
    signatures.append(signature("Beneficiar", brand), signature("Prestator", creator));

    documentBody.replaceChildren(
      element("h1", "", "Contract de colaborare pentru creare de conținut"),
      element("p", "", "Referință ofertă Kollabri: " + quote.agreement.id + "\nModel RO B2B · versiunea 1"),
      article("1. Părțile", "Beneficiar: " + describe(brand), "Prestator: " + describe(creator),
        "Părțile contractează ca profesioniști independenți. Contractul intră în vigoare la data ultimei semnături."),
      article("2. Obiectul și predarea",
        "Pentru campania „" + quote.listing.title + "”, Prestatorul realizează "
          + quantity(quote.agreement.spotCount, "material", "materiale") + ", în format " + quote.listing.format + ", pentru " + platformNames[quote.listing.platform]
          + ". " + (period ? "Perioada de executare agreată este " + period + ", inclusiv. " : "")
          + "Termenul de predare este " + dueDate + ". Condițiile privind livrabilele și publicarea sunt:",
        data.deliverables),
      article("3. Recepția și ajustările",
        "În termen de " + quantity(data.reviewDays, "zi calendaristică", "zile calendaristice")
          + " de la primirea livrabilelor, Beneficiarul comunică în scris acceptarea sau indică punctual abaterile de la cerințele convenite. Părțile documentează eventualele remedieri și termenele lor.",
        "Prețul include " + quantity(data.revisions, "rundă", "runde")
          + " de ajustări în limitele temei convenite. Cerințele noi se acceptă separat în scris. Această limită nu înlătură obligația de a remedia neconformitățile potrivit legii și contractului."),
      article("4. Prețul și plata",
        quote.agreement.totalMinor === 0 && quote.listing.compensationType === "barter"
          ? "Colaborarea se desfășoară în regim barter (schimb de bunuri/servicii). Beneficiarul transmite Prestatorului produsul/pachetul agreat ("
            + (quote.listing.giftedProduct || "conform brief-ului") + (quote.listing.productValueMinor ? ", valoare estimată " + amount(quote.listing.productValueMinor) : "")
            + "), fără o remunerație bănească suplimentară. " + vatTerms[data.vat]
          : "Prețul agreat este " + amount(quote.agreement.totalMinor) + ". " + vatTerms[data.vat]
            + (quote.listing.compensationType === "barter_plus_fee" && quote.listing.giftedProduct
              ? " Suplimentar, Beneficiarul pune la dispoziția Prestatorului pachetul de produs agreat: " + quote.listing.giftedProduct + "."
              : "")
            + " Beneficiarul plătește prin transfer bancar, conform facturii, în termen de "
            + quantity(data.paymentDays, "zi calendaristică", "zile calendaristice")
            + " de la primirea facturii comunicate potrivit legii după recepție. Se aplică dispozițiile imperative privind plata și întârzierea.",
        "Kollabri nu este parte la acest contract, nu procesează plata și nu încasează comisioane în cadrul acestui document."),
      article("5. Drepturile de autor și utilizarea materialelor", rights,
        "Drepturile morale ale autorilor rămân neafectate. Fiecare parte asigură permisiunile necesare pentru materialele pe care le furnizează, inclusiv drepturile terților asupra imaginilor, muzicii, mărcilor și persoanelor reprezentate. Utilizările suplimentare se stabilesc separat, în scris."),
      article("6. Publicitatea și confidențialitatea",
        "Partea care publică materialul sponsorizat marchează clar și vizibil natura publicitară (de exemplu „Publicitate” sau „Parteneriat plătit”), inclusiv prin instrumentele platformei când este cazul. Beneficiarul furnizează informații corecte și susținute despre produsele sau serviciile promovate.",
        "Părțile folosesc materialele și informațiile nepublice primite numai pentru executarea contractului și nu le divulgă, cu excepția persoanelor care trebuie să le cunoască în acest scop sau a divulgărilor impuse prin lege."),
      article("7. Modificări, încetare și litigii",
        "Părțile consemnează modificările în scris. Contractul încetează prin executare, prin acord sau în cazurile prevăzute de lege. Încetarea nu stinge obligațiile deja scadente, iar clauzele privind utilizarea și confidențialitatea continuă să se aplice potrivit prevederilor lor.",
        "Contractul este guvernat de legea română. Părțile încearcă să soluționeze diferendele pe cale amiabilă, fără a renunța la dreptul de a sesiza instanțele competente potrivit legii."),
      element("h2", "", "8. Semnături"),
      signatures
    );
    preview.hidden = false;
    byId("contract-preview-heading").focus();
  }

  function updateLicense() {
    const enabled = fields.namedItem("reuse").value === "organic";
    license.hidden = !enabled;
    license.disabled = !enabled;
  }

  form.addEventListener("input", (event) => {
    event.target.setCustomValidity?.("");
    if (event.target.name === "reuse") updateLicense();
    preview.hidden = true;
    documentBody.replaceChildren();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!quote) {
      showError(loadError, "Nu se poate genera un contract fără o ofertă acceptată.");
      return;
    }
    for (const field of form.querySelectorAll('input:not([type]), textarea')) {
      field.setCustomValidity(field.value.trim() ? "" : "Completează acest câmp.");
    }
    const brandTaxId = taxId(fields.namedItem("brand-taxId").value).replace(/^RO/, "");
    const creatorTaxId = fields.namedItem("creator-taxId");
    if (brandTaxId && brandTaxId === taxId(creatorTaxId.value).replace(/^RO/, "")) {
      creatorTaxId.setCustomValidity("Părțile trebuie să aibă coduri fiscale diferite.");
    }
    const licenseAmount = fields.namedItem("licenseAmount");
    const minor = parseMoney(licenseAmount.value);
    licenseAmount.setCustomValidity(license.disabled || (minor > 0 && minor <= quote.agreement.totalMinor)
      ? "" : "Remunerația trebuie să fie pozitivă și să nu depășească suma ofertei.");
    if (!form.reportValidity()) return;
    const data = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
    generate(data, minor);
  });

  document.querySelectorAll("[data-print-contract]").forEach((button) => {
    button.addEventListener("click", () => window.print());
  });

  async function loadQuote() {
    if (!id || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      status.textContent = "Deschide generatorul din fișa unei colaborări cu ofertă acceptată.";
      return;
    }
    const negotiation = encodeURIComponent(id);
    byId("contract-back").href = "/messages?negotiation=" + negotiation;
    try {
      const data = await request("/negotiations/" + negotiation);
      if (!data.agreement) {
        status.textContent = "Generatorul este disponibil după acceptarea ofertei.";
        return;
      }
      const { listing, agreement } = data;
      const isBarter = listing?.compensationType === "barter";
      if (!listing || !["RON", "EUR"].includes(listing.currency) || !Object.hasOwn(platformNames, listing.platform)
        || !["brand", "creator"].includes(listing.ownerRole)
        || !listing.title || !listing.format || !agreement.id || !validTerms(agreement.totalMinor, agreement.spotCount, isBarter)) {
        throw new Error("Datele ofertei acceptate sunt incomplete.");
      }
      quote = data;
      const format = new Intl.NumberFormat("ro-RO", { style: "currency", currency: listing.currency, currencyDisplay: "code" });
      amount = (minor) => format.format(minor / 100);
      const brandOwnsListing = listing.ownerRole === "brand";
      const initiatorName = listing.isMine ? data.partnerName : "";
      fillParty("brand", brandOwnsListing ? listing.ownerName : initiatorName);
      fillParty("creator", brandOwnsListing ? initiatorName : listing.ownerName);
      fields.namedItem("deliverables").value = growth ? growth.formatStructuredBriefForContract(listing) : (listing.description || "");
      if (listing.usageRights === "organic_30d" || listing.usageRights === "organic_90d" || listing.usageRights === "paid_ads_90d") {
        fields.namedItem("reuse").value = "organic";
        updateLicense();
        fields.namedItem("licenseMonths").value = listing.usageRights === "organic_30d" ? "1" : "3";
        fields.namedItem("territory").value = "România și Uniunea Europeană";
        fields.namedItem("channels").value = "Conturile oficiale de social media ale brandului";
        if (agreement.totalMinor > 0) {
          fields.namedItem("licenseAmount").value = ((Math.max(100, Math.round(agreement.totalMinor * 0.15))) / 100).toFixed(2);
        }
      }
      const deadline = agreedDeadline();
      if (deadline) {
        const dateField = fields.namedItem("dueDate");
        dateField.disabled = true;
        dateField.closest("label").hidden = true;
        const period = agreedPeriod(listing);
        const schedule = byId("contract-schedule");
        schedule.textContent = (period ? "Perioada agreată: " + period + ". " : "") + "Termenul de predare: " + formatDate(deadline) + ".";
        schedule.hidden = false;
      }
      byId("contract-offer").textContent = listing.title + " · " + platformNames[listing.platform] + " · "
        + agreement.spotCount + " × " + listing.format + " · " + amount(agreement.totalMinor);
      status.textContent = "";
      form.hidden = false;
    } catch (error) {
      status.textContent = "";
      if (error.status === 401) {
        const login = byId("contract-login");
        login.href = "/login?contract=1&negotiation=" + negotiation;
        login.hidden = false;
        status.textContent = "Autentifică-te în contul participant la această colaborare.";
      } else if (error.status === 404) {
        showError(loadError, "Oferta nu este disponibilă pentru acest cont.");
      } else {
        console.error("Could not load the accepted offer.", error);
        showError(loadError, "Nu am putut încărca oferta acceptată. Reîncarcă pagina și încearcă din nou.");
      }
    }
  }

  loadQuote();
})();
