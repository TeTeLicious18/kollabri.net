(function () {
  "use strict";

  var API_BASE = "/api";

  function setFeedback(message, isError) {
    var el = document.getElementById("feedback");
    if (!el) return;
    el.textContent = message || "";
    el.style.color = isError ? "var(--color-warning)" : "var(--color-muted)";
  }

  function showSignedIn(user) {
    document.getElementById("login-form").hidden = true;
    document.getElementById("register-form").hidden = true;
    document.querySelector('[data-chip-group="auth-tab"]').hidden = true;
    var panel = document.getElementById("signed-in-panel");
    panel.hidden = false;
    document.getElementById("signed-in-email").textContent = user.email;
    document.getElementById("signed-in-role").textContent =
      "Signed in as " + (user.role === "brand" ? "a brand" : "a creator");
  }

  function redirectAfterAuth(user) {
    var destination = user.role === "brand" ? "discover.html" : "creators.html";
    setTimeout(function () {
      window.location.href = destination;
    }, 600);
  }

  function showForms() {
    document.getElementById("signed-in-panel").hidden = true;
    document.querySelector('[data-chip-group="auth-tab"]').hidden = false;
    setActiveTab("login");
  }

  function setActiveTab(tab) {
    document.querySelectorAll('[data-chip-group="auth-tab"] .chip').forEach(function (chip) {
      var isActive = chip.getAttribute("data-tab") === tab;
      chip.classList.toggle("is-active", isActive);
      chip.setAttribute("aria-pressed", String(isActive));
    });
    document.getElementById("login-form").hidden = tab !== "login";
    document.getElementById("register-form").hidden = tab !== "register";
  }

  function setupTabs() {
    var group = document.querySelector('[data-chip-group="auth-tab"]');
    group.addEventListener("click", function (event) {
      var chip = event.target.closest(".chip");
      if (!chip) return;
      setFeedback("");
      setActiveTab(chip.getAttribute("data-tab"));
    });
  }

  function setupRoleToggle() {
    var group = document.querySelector('[data-chip-group="register-role"]');
    var nameLabel = document.getElementById("register-name-label");
    var genderField = document.getElementById("register-gender-field");
    group.addEventListener("click", function (event) {
      var chip = event.target.closest(".chip");
      if (!chip) return;
      group.querySelectorAll(".chip").forEach(function (c) {
        c.classList.remove("is-active");
        c.setAttribute("aria-pressed", "false");
      });
      chip.classList.add("is-active");
      chip.setAttribute("aria-pressed", "true");
      var isCreator = chip.getAttribute("data-role") !== "brand";
      nameLabel.textContent = isCreator ? "Name or creator handle" : "Company name";
      genderField.hidden = !isCreator;
    });
  }

  function setupGenderToggle() {
    var group = document.querySelector('[data-chip-group="register-gender"]');
    group.addEventListener("click", function (event) {
      var chip = event.target.closest(".chip");
      if (!chip) return;
      var alreadyActive = chip.classList.contains("is-active");
      group.querySelectorAll(".chip").forEach(function (c) {
        c.classList.remove("is-active");
        c.setAttribute("aria-pressed", "false");
      });
      // Clicking the already-selected option clears it, since gender is optional.
      if (!alreadyActive) {
        chip.classList.add("is-active");
        chip.setAttribute("aria-pressed", "true");
      }
    });
  }

  function getActiveGender() {
    var active = document.querySelector('[data-chip-group="register-gender"] .chip.is-active');
    return active ? active.getAttribute("data-gender") : null;
  }

  function getActiveRole() {
    var active = document.querySelector('[data-chip-group="register-role"] .chip.is-active');
    return active ? active.getAttribute("data-role") : "creator";
  }

  async function postJson(path, body) {
    var response = await fetch(API_BASE + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body)
    });
    var data = null;
    try {
      data = await response.json();
    } catch (err) {
      data = null;
    }
    if (!response.ok) {
      throw new Error((data && data.error) || "Something went wrong (HTTP " + response.status + ").");
    }
    return data;
  }

  function setupLoginForm() {
    document.getElementById("login-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      setFeedback("Signing in...");
      try {
        var user = await postJson("/auth/login", {
          email: document.getElementById("login-email").value,
          password: document.getElementById("login-password").value
        });
        setFeedback("Signed in. Taking you to your " + (user.role === "brand" ? "brand" : "creator") + " page...");
        showSignedIn(user);
        redirectAfterAuth(user);
      } catch (err) {
        setFeedback(err.message, true);
      }
    });
  }

  function setupRegisterForm() {
    document.getElementById("register-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      setFeedback("Creating your account...");
      try {
        var role = getActiveRole();
        var user = await postJson("/auth/register", {
          email: document.getElementById("register-email").value,
          password: document.getElementById("register-password").value,
          role: role,
          displayName: document.getElementById("register-name").value,
          gender: role === "creator" ? getActiveGender() : null
        });
        setFeedback("Account created. Taking you to your " + (user.role === "brand" ? "brand" : "creator") + " page...");
        showSignedIn(user);
        redirectAfterAuth(user);
      } catch (err) {
        setFeedback(err.message, true);
      }
    });
  }

  function setupLogout() {
    document.getElementById("logout-btn").addEventListener("click", async function () {
      await fetch(API_BASE + "/auth/logout", { method: "POST", credentials: "include" });
      showForms();
    });
  }

  function setupPasswordToggles() {
    document.querySelectorAll("[data-password-toggle]").forEach(function (button) {
      button.addEventListener("click", function () {
        var input = document.getElementById(button.getAttribute("data-password-toggle"));
        var isHidden = input.type === "password";
        input.type = isHidden ? "text" : "password";
        button.textContent = isHidden ? "Hide" : "Show";
      });
    });
  }

  async function checkExistingSession() {
    try {
      var response = await fetch(API_BASE + "/auth/me", { credentials: "include" });
      if (response.ok) {
        var user = await response.json();
        showSignedIn(user);
      }
    } catch (err) {
      // Not signed in or API unreachable; leave the forms visible.
    }
  }

  function applyInitialTabFromUrl() {
    var params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "register") {
      setActiveTab("register");
    }
  }

  setupTabs();
  setupRoleToggle();
  setupGenderToggle();
  setupPasswordToggles();
  setupLoginForm();
  setupRegisterForm();
  setupLogout();
  applyInitialTabFromUrl();
  checkExistingSession();
})();
