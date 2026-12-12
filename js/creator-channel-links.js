(function () {
  "use strict";

  const hosts = {
    instagram: ["www.instagram.com", "instagram.com"],
    youtube: ["www.youtube.com", "youtube.com", "m.youtube.com"],
    tiktok: ["www.tiktok.com", "tiktok.com", "m.tiktok.com"]
  };
  const instagramPages = /^(accounts|direct|explore|p|reel|reels|share|stories|tv)$/i;
  const channelId = /^UC[a-zA-Z0-9_-]{22}$/;
  const channelTabs = /^(featured|videos|shorts|streams|playlists|community|posts|podcasts|channels|about|live)$/;

  function profile(platform, path, label, value) {
    const url = "https://" + hosts[platform][0] + "/" + path;
    return { url, label, value: value ?? url };
  }

  function youtubeChannel(type, id) {
    if (type === "channel" ? !channelId.test(id) : !/^[\p{L}\p{M}\p{N}_.-]{1,100}$/u.test(id)) return null;
    return profile("youtube", type + "/" + encodeURIComponent(id), type === "channel" ? "channel" : id);
  }

  function parse(platform, input) {
    if (!Object.hasOwn(hosts, platform) || typeof input !== "string") return null;
    const raw = input.trim();
    if (!raw || raw.length > 2048 || /[\s\\]/.test(raw)) return null;

    let handle = raw;
    if (/[:/]/.test(raw) || hosts[platform].includes(raw.toLowerCase())) {
      let url;
      let parts;
      try {
        url = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
        parts = url.pathname.slice(1).replace(/\/$/, "").split("/").map(decodeURIComponent);
      } catch (error) {
        if (error instanceof TypeError || error instanceof URIError) return null;
        throw error;
      }
      if (!["https:", "http:"].includes(url.protocol) || !hosts[platform].includes(url.hostname) ||
          url.port || url.username || url.password) return null;

      if (platform === "youtube" && /^(channel|c|user)$/.test(parts[0])) {
        if (parts.length === 2 || (parts.length === 3 && channelTabs.test(parts[2]))) {
          return youtubeChannel(parts[0], parts[1]);
        }
        return null;
      }
      if (parts.length !== 1 && !(platform === "youtube" && parts.length === 2 && channelTabs.test(parts[1])))
        return null;
      handle = parts[0];
      if (platform !== "instagram" && !handle.startsWith("@")) return null;
    } else if (platform === "youtube" && channelId.test(raw)) {
      return youtubeChannel("channel", raw);
    }

    const name = handle.replace(/^@/, "");
    if (platform === "instagram" && (!/^[a-z0-9_.]{1,30}$/i.test(name) || !/\w/.test(name) || instagramPages.test(name)))
      return null;
    if (platform === "tiktok" && (!/^[a-z0-9_.]{1,24}$/i.test(name) || name.endsWith("."))) return null;
    if (platform === "youtube" && !/^[\p{L}\p{N}][\p{L}\p{M}\p{N}_.\u00b7-]{0,29}$/u.test(name)) return null;
    return profile(platform, (platform === "instagram" ? "" : "@") + encodeURIComponent(name), "@" + name, "@" + name);
  }

  window.CreatorChannelLinks = { parse };
})();
