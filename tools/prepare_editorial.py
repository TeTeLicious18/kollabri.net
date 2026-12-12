from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]

THEME = """  <script>
    (() => {
      const param = new URLSearchParams(window.location.search).get("scoutTheme");
      let savedTheme;
      try { savedTheme = localStorage.getItem("kollabri-editorial-theme"); }
      catch { /* The system setting still works when storage is disabled. */ }
      const theme =
        [param, savedTheme].find((value) => value === "light" || value === "dark") ||
        (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      document.documentElement.setAttribute("data-theme", theme);
    })();
  </script>
"""

for page in sorted(ROOT.glob("*.html")):
    html = page.read_text(encoding="utf-8")
    if "css/editorial.css" in html:
        updated = re.sub(r"  <script>\n    \(\(\) => \{\n      const param = .*?</script>\n", THEME, html, count=1, flags=re.S)
        if "img/editorial/kollabri-mark.svg" not in updated:
            updated = updated.replace('  <meta charset="UTF-8">', '  <meta charset="UTF-8">\n  <link rel="icon" type="image/svg+xml" href="img/editorial/kollabri-mark.svg">', 1)
        if updated != html:
            page.write_text(updated, encoding="utf-8")
        continue
    html = re.sub(r'  <script src="js/bg\.js[^"]*" defer></script>\n', "", html)
    html = html.replace("<head>\n", "<head>\n" + THEME, 1)
    html = html.replace('  <meta charset="UTF-8">', '  <meta charset="UTF-8">\n  <link rel="icon" type="image/svg+xml" href="img/editorial/kollabri-mark.svg">', 1)
    html = html.replace("</head>", '  <link rel="stylesheet" href="css/editorial.css?v=1">\n  <script src="js/editorial.js?v=1" defer></script>\n</head>', 1)
    html = html.replace("<body>", f'<body data-page="{page.stem}">', 1)
    html = html.replace("http://localhost:8736/dashboard.html?demo=1", "dashboard.html?demo=1")
    page.write_text(html, encoding="utf-8")
