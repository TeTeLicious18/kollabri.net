(function () {
  "use strict";

  // Toggles a chip's selected state within its multi-select group.
  function setupChipGroups() {
    document.querySelectorAll("[data-chip-group]").forEach(function (group) {
      group.addEventListener("click", function (event) {
        var chip = event.target.closest(".chip");
        if (!chip || !group.contains(chip)) {
          return;
        }
        chip.classList.toggle("is-active");
        chip.setAttribute("aria-pressed", chip.classList.contains("is-active"));
      });
    });
  }

  // "Connect" only reports status today: real OAuth sync needs each platform's
  // API approval and a backend, which don't exist yet (see repo issues).
  function setupConnectButtons() {
    document.querySelectorAll("[data-connect]").forEach(function (button) {
      button.addEventListener("click", function () {
        var card = button.closest(".platform-card");
        var feedback = card ? card.querySelector(".connect-feedback") : null;
        if (feedback) {
          feedback.textContent =
            "Live sync isn't available yet. This will connect automatically once Kollabri's backend integration with this platform is ready.";
        }
      });
    });
  }

  function getSelectedChipLabels(groupName) {
    var group = document.querySelector('[data-chip-group="' + groupName + '"]');
    if (!group) {
      return [];
    }
    return Array.prototype.map.call(group.querySelectorAll(".chip.is-active"), function (chip) {
      return chip.textContent.trim();
    });
  }

  function renderTags(container, labels, emptyText) {
    if (!container) {
      return;
    }
    container.innerHTML = "";
    if (!labels.length) {
      var empty = document.createElement("p");
      empty.className = "preview-empty";
      empty.textContent = emptyText;
      container.appendChild(empty);
      return;
    }
    labels.forEach(function (label) {
      var tag = document.createElement("span");
      tag.className = "chip";
      tag.textContent = label;
      container.appendChild(tag);
    });
  }

  function setupPreview() {
    var previewBtn = document.getElementById("preview-profile");
    var previewCard = document.getElementById("profile-preview");
    if (!previewBtn || !previewCard) {
      return;
    }

    previewBtn.addEventListener("click", function () {
      var nameInput = document.getElementById("creator-name");
      var bioInput = document.getElementById("creator-bio");

      document.getElementById("preview-name").textContent =
        (nameInput && nameInput.value.trim()) || "Your name";
      document.getElementById("preview-bio").textContent =
        (bioInput && bioInput.value.trim()) || "No bio added yet.";

      renderTags(
        document.getElementById("preview-age-groups"),
        getSelectedChipLabels("age-groups"),
        "No audience age groups selected yet."
      );
      renderTags(
        document.getElementById("preview-niches"),
        getSelectedChipLabels("niches"),
        "No content focus selected yet."
      );
      renderTags(
        document.getElementById("preview-promote"),
        getSelectedChipLabels("promote"),
        "No promotion interests selected yet."
      );

      previewCard.hidden = false;
      previewCard.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  setupChipGroups();
  setupConnectButtons();
  setupPreview();
})();
