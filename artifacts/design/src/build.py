"""Inline fonts, QR and script into ../demo.html. Usage: python3 build.py <dir with the two @fontsource-variable packages> <qr.txt>"""
import base64, pathlib, sys
here, f = pathlib.Path(__file__).parent, pathlib.Path(sys.argv[1])
b = lambda p: base64.b64encode((f / p).read_bytes()).decode()
face = lambda n, p, x="": f"@font-face{{font-family:'{n}';font-weight:100 900;{x}src:url(data:font/woff2;base64,{b(p)}) format('woff2')}}"
css = "<style>" + face("Anybody", "anybody/files/anybody-latin-standard-normal.woff2", "font-stretch:50% 150%;") + face("Instrument Sans", "instrument-sans/files/instrument-sans-latin-wght-normal.woff2") + "</style>"
js = (here / "demo.js").read_text().replace("__QR__", pathlib.Path(sys.argv[2]).read_text().strip())
html = (here / "demo.html").read_text().replace("<!--FONTS-->", css).replace('<script src="demo.js"></script>', f"<script>\n{js}</script>")
(here.parent / "demo.html").write_text(html)
