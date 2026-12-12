import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const window = {};
runInNewContext(readFileSync(new URL("../../js/creator-channel-links.js", import.meta.url), "utf8"),
  { window, URL, TypeError });
const { parse } = window.CreatorChannelLinks;

test("Instagram and TikTok handles and copied links resolve to the same clean profile", () => {
  for (const [platform, input, url] of [
    ["instagram", " instagram.com/studio.demo/?igsh=example#section ", "https://www.instagram.com/studio.demo"],
    ["tiktok", "https://m.tiktok.com/@studio_demo?lang=en", "https://www.tiktok.com/@studio_demo"]
  ]) {
    const reference = parse(platform, input);
    assert.equal(reference.url, url);
    assert.equal(parse(platform, reference.value.slice(1)).url, url);
    assert.equal(parse(platform, reference.value).url, url);
  }
});

test("YouTube preserves handle, channel ID and legacy channel links", () => {
  const id = "UC1234567890123456789012";
  assert.equal(parse("youtube", "https://www.youtube.com/@caf%C3%A9/shorts?si=example").value, "@caf\u00e9");
  for (const reference of [id, "https://www.youtube.com/channel/" + id + "/videos"]) {
    assert.equal(parse("youtube", reference).value, "https://www.youtube.com/channel/" + id);
  }
  assert.equal(parse("youtube", "youtube.com/user/StudioDemo?si=example").url, "https://www.youtube.com/user/StudioDemo");
});

test("invalid sources never become links to a social profile", () => {
  for (const [platform, reference] of [
    ["instagram", "https://instagram.com.example.invalid/creator"],
    ["instagram", "https://viewer@example@instagram.com/creator"],
    ["instagram", "https://instagram.com/p/post-id"],
    ["instagram", "https://instagram.com/studio%2Fdemo"],
    ["instagram", "https://instagram.com/%ZZ"],
    ["instagram", "https://instagram.com/"],
    ["tiktok", "https://vm.tiktok.com/example"],
    ["tiktok", "https://www.tiktok.com/@creator/video/123456"],
    ["tiktok", "https://www.instagram.com/creator"],
    ["youtube", "https://youtu.be/video-id"],
    ["youtube", "https://www.youtube.com/watch?v=example"],
    ["youtube", "javascript:alert(1)"]
  ]) assert.equal(parse(platform, reference), null, reference);
});
