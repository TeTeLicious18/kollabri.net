(function () {
  "use strict";

  if (!["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)) return;
  document.querySelectorAll("[data-local-collaboration-guide], [data-collaboration-preview-link]")
    .forEach((item) => { item.hidden = false; });

  const params = new URLSearchParams(window.location.search);
  const template = document.getElementById("collaboration-preview-template");
  if (!template || params.get("preview") !== "collaboration") return;

  const { element, showError } = window.MarketplaceUI;
  document.querySelector("main").replaceChildren(template.content.cloneNode(true));
  document.title = "Kollabri - Collaboration preview";
  const get = (name) => document.getElementById("collaboration-" + name);
  const roles = { brand: "Brand", creator: "Creator" };
  let role = params.get("role") === "creator" ? "creator" : "brand";
  const store = window.CollaborationPreviewStorage;
  const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("kollabri-collaboration-review") : null;
  const videoTypes = { mp4: "video/mp4", webm: "video/webm" };
  const maxVideoMiB = 100;
  const approval = {
    subject: "Approved for posting",
    message: "This version is approved. You can now publish it on your selected platform. Kollabri does not publish it for you."
  };
  const stages = {
    review: {
      step: 1, label: "Material in review", owner: "brand", title: "Review Mara's final material",
      description: "Watch the uploaded video here or open the private link. Then approve the material or send written feedback."
    },
    revision: {
      step: 0, label: "Changes requested", owner: "creator", title: "Send an updated version",
      description: "Read the brand's feedback, paste the updated link, and optionally attach the revised video."
    },
    approved: {
      step: 2, label: "Approved", title: approval.subject, description: approval.message
    }
  };
  const transitions = {
    approve: { role: "brand", from: ["review"], to: "approved", ...approval },
    revision: { role: "brand", from: ["review"], to: "revision", field: "note", subject: "Changes requested" },
    material: { role: "creator", from: ["review", "revision"], to: "review", field: "materialUrl",
      subject: "Private material updated" }
  };

  function sample() {
    return {
      version: 0,
      stage: "review",
      note: "",
      materialUrl: "https://example.com/?demo=private-material",
      notifications: [
        { role: "brand", subject: "Final material submitted", message: "Mara shared the finished Reel privately for review.", read: false },
        { role: "creator", subject: "Collaboration accepted", message: "Sanitar Studio accepted your offer.", read: true }
      ]
    };
  }

  function loadPreviousDemo() {
    try {
      const stored = sessionStorage.getItem("kollabri-collaboration-preview-v2");
      if (stored === null) return sample();
      const saved = JSON.parse(stored);
      if (saved && Object.hasOwn(stages, saved.stage) && Array.isArray(saved.notifications)) {
        if (saved.stage === "approved" && saved.notifications[0]?.subject === "Private delivery approved") {
          Object.assign(saved.notifications[0], approval);
        }
        return { ...saved, version: 0 };
      }
    } catch (error) {
      if (!(error instanceof DOMException || error instanceof SyntaxError)) throw error;
    }
    showError(get("storage-warning"), "The previous demo could not be loaded. A fresh example is shown.");
    return sample();
  }

  let state = null;
  let file = null;
  let playingFile = null;
  let videoUrl = null;
  let busy = false;
  let refreshNeeded = false;

  async function refreshFromStorage() {
    if (busy) {
      refreshNeeded = true;
      return;
    }
    setBusy(true);
    try {
      let saved;
      try {
        saved = await store.read();
      } catch {
        showError(get("storage-warning"), "Local review storage is unavailable. Reload the page to try again.");
        return;
      }
      if (state && (saved.state?.version ?? 0) === state.version) return;
      state = saved.state ?? loadPreviousDemo();
      file = saved.video;
      render();
    } finally {
      finishStorageWork();
    }
  }

  function finishStorageWork() {
    setBusy(false);
    if (refreshNeeded) {
      refreshNeeded = false;
      void refreshFromStorage();
    }
  }

  function setBusy(value) {
    busy = value;
    get("actions").setAttribute("aria-busy", String(value));
    document.querySelectorAll("[data-preview-role], #collaboration-reset, #collaboration-actions :is(button, input, textarea)")
      .forEach((control) => { control.disabled = value || !state; });
    get("mark-read").disabled = value || !state || !state.notifications.some((item) => item.role === role && !item.read);
  }

  async function commit(nextState, nextVideo, { announcement, focusNext = false, draw = render } = {}) {
    if (busy || !state) return;
    showError(get("error"), "");
    nextState.version = state.version + 1;
    setBusy(true);
    try {
      let latest;
      try {
        if (!(await store.write(nextState, nextVideo))) latest = await store.read();
      } catch {
        const message = nextVideo
          ? "The video couldn't be saved in this browser. Try a smaller video or send the link without a file."
          : "The change couldn't be saved in this browser. Try again.";
        showError(get("error"), message);
        return;
      }
      if (latest) {
        state = latest.state ?? loadPreviousDemo();
        file = latest.video;
        render();
        showError(get("error"), "The review changed in another tab. Check the latest version and try again.");
        return;
      }
      state = nextState;
      if (nextVideo !== undefined) file = nextVideo;
      draw();
      if (announcement) get("announcement").textContent = announcement;
      if (focusNext) get("next-title").focus();
      channel?.postMessage(null);
    } finally {
      finishStorageWork();
    }
  }

  function privateMaterialUrl(value) {
    let url;
    try {
      url = new URL(value);
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      return null;
    }
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  }

  function update(action, value = "", selectedFile = null) {
    if (busy || !state) return;
    const change = transitions[action];
    if (change.role !== role || !change.from.includes(state.stage)) {
      showError(get("error"), "That action isn't available at this step.");
      return;
    }
    const next = { ...state, stage: change.to };
    if (change.field) {
      const clean = action === "revision" ? value.trim() : privateMaterialUrl(value);
      if (!clean) {
        showError(get("error"), action === "revision" ? "Add a note for the creator." : "Enter a valid HTTPS link.");
        return;
      }
      next[change.field] = clean;
    }
    if (selectedFile) {
      const extension = /\.(mp4|webm)$/i.exec(selectedFile.name)?.[1].toLowerCase();
      const expectedType = videoTypes[extension];
      if (!expectedType || (selectedFile.type && selectedFile.type !== expectedType)) {
        showError(get("error"), "Choose an MP4 or WebM video.");
        return;
      }
      if (!selectedFile.size || selectedFile.size > maxVideoMiB * 1024 * 1024) {
        showError(get("error"), `Choose a non-empty video no larger than ${maxVideoMiB} MB.`);
        return;
      }
      if (!selectedFile.type) {
        selectedFile = new File([selectedFile], selectedFile.name, { type: expectedType });
      }
    }
    const materialMessage = selectedFile
      ? "Mara shared a private link and a temporary video for review."
      : "Mara shared a private link for review.";
    next.notifications = [{
      role: role === "brand" ? "creator" : "brand", subject: change.subject,
      message: action === "material" ? materialMessage : change.message || next.note, read: false
    }, ...state.notifications];

    // Revision requests leave the submitted video intact; a replacement or approval removes it.
    const nextVideo = action === "material" ? selectedFile : action === "approve" ? null : undefined;
    void commit(next, nextVideo, { announcement: change.subject + ".", focusNext: true });
  }

  function button(label, primary = false) {
    const node = element("button", "btn btn-sm " + (primary ? "btn-primary" : "btn-secondary"), label);
    node.type = "button";
    return node;
  }

  function actionForm(action, title, submit, placeholder) {
    const form = element("form", "collaboration-action-form");
    const label = element("label", "field");
    const link = action !== "revision";
    const input = element(link ? "input" : "textarea");
    if (link) input.type = "url";
    else input.rows = 2;
    input.required = true;
    input.maxLength = 500;
    input.placeholder = placeholder;
    label.append(element("span", "", title), input);
    const buttons = element("div", "collaboration-action-buttons");
    const send = button(submit, link);
    send.type = "submit";
    buttons.append(send);
    if (link) {
      const sampleLink = button("Use sample link");
      sampleLink.addEventListener("click", () => {
        input.value = "https://example.com/?demo=" + action;
        input.focus();
      });
      buttons.append(sampleLink);
    }
    form.append(label, buttons);
    let upload;
    if (link) {
      const hint = element("p", "field-hint", "On the hosting platform, grant access to the brand's account only. Do not use an anyone-with-the-link setting.");
      hint.id = "collaboration-link-guidance";
      input.setAttribute("aria-describedby", hint.id);
      const uploadLabel = element("label", "field collaboration-upload");
      upload = element("input");
      upload.type = "file";
      upload.accept = ".mp4,.webm,video/mp4,video/webm";
      const uploadHint = element("p", "field-hint",
        `MP4 or WebM, up to ${maxVideoMiB} MB. The brand can watch it here until final approval. Each submission replaces the previous upload.`);
      uploadHint.id = "collaboration-upload-guidance";
      upload.setAttribute("aria-describedby", uploadHint.id);
      uploadLabel.append(element("span", "", "Upload video (optional)"), upload);
      label.after(hint, uploadLabel, uploadHint);
    }
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      update(action, input.value, upload?.files[0] ?? null);
    });
    return { form, buttons };
  }

  function renderActions(stage) {
    const actions = get("actions");
    actions.replaceChildren();
    if (role === "creator" && transitions.material.from.includes(state.stage)) {
      const submit = state.stage === "revision" ? "Resubmit for review" : "Send for review";
      actions.append(actionForm("material", "Private final material link", submit, "https://...").form);
    } else if (stage.owner === role && state.stage === "review") {
      const { form, buttons } = actionForm("revision", "Written feedback for the creator",
        "Send for modifications", "What would you like the creator to change?");
      const accept = button("Accept material", true);
      accept.addEventListener("click", () => update("approve"));
      buttons.prepend(accept);
      actions.append(form);
    }
  }

  function renderReviewLog() {
    const log = get("review-log");
    const messages = [...state.notifications].reverse();
    log.replaceChildren(...messages.map((update) => {
      const item = element("li");
      const sender = update.role === "creator" ? "Brand" : "Creator";
      item.append(element("p", "collaboration-message-sender", sender),
        element("strong", "", update.subject), element("p", "field-hint", update.message));
      return item;
    }));
    log.scrollTop = log.scrollHeight;
  }

  function renderNotifications() {
    const notifications = state.notifications.filter((update) => update.role === role);
    const unread = notifications.filter((update) => !update.read).length;
    get("update-role").textContent = roles[role] + " inbox";
    get("unread").textContent = `${unread} unread`;
    get("notifications").replaceChildren(...notifications.map((update) => {
      const item = element("li", update.read ? "" : "is-unread");
      item.append(element("strong", "", update.subject));
      if (!update.read) item.append(element("span", "visually-hidden", " (Unread)"));
      item.append(element("p", "field-hint", update.message));
      return item;
    }));
    get("mark-read").disabled = busy || unread === 0;
  }

  function renderVideo() {
    const preview = get("video");
    const video = get("player");
    const visibleFile = role === "brand" && state.stage !== "approved" ? file : null;
    if (visibleFile === playingFile) return;

    if (videoUrl) {
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(videoUrl);
      videoUrl = null;
    }
    playingFile = visibleFile;
    preview.hidden = !visibleFile;
    get("playback-error").hidden = true;
    get("video-name").textContent = visibleFile?.name ?? "";
    if (visibleFile) {
      videoUrl = URL.createObjectURL(visibleFile);
      video.src = videoUrl;
    }
  }

  function render() {
    const stage = stages[state.stage];
    document.querySelectorAll("[data-preview-role]").forEach((item) => {
      item.setAttribute("aria-pressed", String(item.dataset.previewRole === role));
    });
    get("stage").textContent = stage.label;
    const steps = document.querySelectorAll(".collaboration-steps li");
    steps.forEach((item, index) => {
      item.classList.toggle("is-done", index < stage.step);
      if (index === stage.step) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
    });
    get("next-owner").textContent = !stage.owner ? "Delivery complete"
      : stage.owner === role ? "Your next step" : "Waiting for " + (role === "brand" ? "the creator" : "the brand");
    const submitting = role === "creator" && state.stage === "review";
    get("next-title").textContent = submitting ? "Share your material for review" : stage.title;
    get("next-description").textContent = submitting
      ? "Add one private link and, if you like, a video the brand can watch here." : stage.description;
    get("revision").hidden = !(state.stage === "revision" && state.note);
    get("revision").textContent = state.note;
    const materialUrl = role === "brand" ? privateMaterialUrl(state.materialUrl) : null;
    const materialLink = get("material-link");
    materialLink.hidden = materialUrl === null;
    if (materialUrl) materialLink.href = materialUrl;
    else materialLink.removeAttribute("href");
    get("cleanup").hidden = state.stage !== "approved";
    get("dashboard").hidden = role !== "brand";
    showError(get("error"), "");
    renderVideo();
    renderActions(stage);
    renderNotifications();
    renderReviewLog();
  }

  get("next-title").tabIndex = -1;
  document.querySelectorAll("[data-preview-role]").forEach((item) => {
    item.addEventListener("click", () => {
      if (busy || !state || role === item.dataset.previewRole) return;
      role = item.dataset.previewRole;
      render();
      get("announcement").textContent = roles[role] + " view.";
    });
  });
  get("mark-read").addEventListener("click", () => {
    const notifications = state.notifications.map((item) => item.role === role ? { ...item, read: true } : item);
    void commit({ ...state, notifications }, undefined, {
      announcement: "Notifications marked as read.", draw: renderNotifications
    });
  });
  get("reset").addEventListener("click", () => {
    void commit(sample(), null, { announcement: "The demo has been reset." });
  });
  get("player").addEventListener("error", () => { get("playback-error").hidden = !playingFile; });
  channel?.addEventListener("message", refreshFromStorage);
  window.addEventListener("pageshow", (event) => { if (event.persisted) void refreshFromStorage(); });
  void refreshFromStorage();
})();
