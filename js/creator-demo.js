(function () {
  "use strict";

  var grid = document.getElementById("demo-grid");
  var status = document.getElementById("demo-status");
  var search = document.getElementById("demo-search");
  var dialog = document.getElementById("demo-profile");
  var dialogContent = document.getElementById("demo-profile-content");
  var numbers = new Intl.NumberFormat("en");

  function element(tag, text, className) {
    var node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function addLink(parent, label, value) {
    var url = URL.canParse(value) ? new URL(value) : null;
    if (!url || url.protocol !== "https:") return;
    var link = element("a", label);
    link.href = url.href;
    link.rel = "noreferrer";
    link.target = "_blank";
    parent.appendChild(link);
  }

  function portrait(profile) {
    var cover = element("div", null, "demo-portrait");
    window.renderEditorialAvatar(cover, profile, "demo-initials");
    return cover;
  }

  function credit(profile) {
    var note = element("p", null, "demo-credit");
    if (profile.photo) {
      addLink(note, profile.photo.credit, profile.photo.sourceUrl);
      note.append(" \u00b7 ");
      addLink(note, profile.photo.license, profile.photo.licenseUrl);
    }
    return note;
  }

  function nicheTags(profile) {
    var tags = element("ul", null, "demo-tags");
    profile.niches.forEach(function (niche) { tags.appendChild(element("li", niche)); });
    return tags;
  }

  function render(entry) {
    var profile = entry.profile;
    var card = element("article", null, "creator-card demo-card");
    var cover = portrait(profile);
    cover.appendChild(element("span", "#" + entry.rank, "demo-rank"));
    card.appendChild(cover);
    var content = element("div", null, "demo-card-content");
    content.appendChild(element("h2", profile.displayName));
    var instagram = profile.channels.find(function (channel) { return channel.platform === "Instagram"; });
    if (instagram) {
      content.appendChild(element("p", instagram.handle, "demo-handle"));
      if (instagram.followers != null) {
        var stat = element("p", null, "demo-stat");
        stat.append(element("strong", (instagram.rounded ? "~" : "") + numbers.format(instagram.followers)),
          element("span", "Instagram followers"));
        content.appendChild(stat);
      }
    }
    if (profile.niches.length) content.appendChild(nicheTags(profile));
    if (profile.photo) content.appendChild(credit(profile));
    var button = element("button", "View profile", "btn btn-secondary demo-open");
    button.type = "button";
    button.setAttribute("aria-label", "View profile: " + profile.displayName);
    button.setAttribute("aria-haspopup", "dialog");
    button.addEventListener("click", function () { openProfile(entry); });
    content.appendChild(button);
    card.appendChild(content);
    return card;
  }

  function openProfile(entry) {
    var profile = entry.profile;
    var title = element("h2", profile.displayName);
    title.id = "demo-profile-name";
    var intro = element("div", null, "demo-profile-intro");
    intro.append(portrait(profile), title, element("p", "Editorial preview \u00b7 Not a Kollabri member", "demo-handle"));
    if (profile.photo) intro.appendChild(credit(profile));
    if (profile.bio) intro.appendChild(element("p", profile.bio));
    if (profile.niches.length) intro.appendChild(nicheTags(profile));
    var channels = element("ul", null, "demo-channels");
    profile.channels.forEach(function (channel) {
      var item = element("li");
      addLink(item, channel.platform + " " + channel.handle, channel.url);
      if (channel.followers != null) {
        var metric = channel.platform === "YouTube" ? " subscribers" : " followers";
        var source = element("p", (channel.rounded ? "~" : "") + numbers.format(channel.followers) + metric + " (" + channel.checkedOn + ") ");
        addLink(source, "Source", channel.sourceUrl);
        item.appendChild(source);
      }
      channels.appendChild(item);
    });
    dialogContent.replaceChildren(intro, element("h3", "Public channels"), channels);
    dialog.showModal();
  }

  async function load() {
    try {
      var response = await fetch("/api/demo/creators", { cache: "no-store" });
      if (!response.ok) throw new Error("Catalogue HTTP status: " + response.status);
      var profiles = (await response.json()).map(function (profile, index) {
        return { profile: profile, rank: index + 1 };
      });
      document.getElementById("demo-filter").hidden = !profiles.length;
      function update(exactHandle) {
        var query = search.value.trim().toLocaleLowerCase("en");
        var results = profiles.filter(function (entry) {
          var profile = entry.profile;
          if (exactHandle) {
            return profile.channels.some(function (channel) {
              return channel.platform === "Instagram" && channel.handle.toLowerCase() === exactHandle;
            });
          }
          return [profile.displayName].concat(profile.niches, profile.channels.map(function (channel) {
            return channel.handle;
          })).join(" ").toLocaleLowerCase("en").includes(query);
        });
        grid.replaceChildren(...results.map(render));
        status.textContent = results.length + " of " + profiles.length + " profiles";
      }
      var selected = new URLSearchParams(location.search).get("creator");
      var exactHandle = selected && /^@[a-z0-9._]{1,30}$/i.test(selected) ? selected.toLowerCase() : "";
      if (exactHandle) search.value = exactHandle;
      search.addEventListener("input", function () { update(); });
      update(exactHandle);
    } catch (error) {
      console.error("Unable to load the creator catalogue.", error);
      status.textContent = "Could not load the creator catalogue. Try again later.";
    }
  }

  dialog.addEventListener("keydown", function (event) {
    if (event.key !== "Escape" || !dialog.open) return;
    event.preventDefault();
    dialog.close();
  });

  load();
})();
