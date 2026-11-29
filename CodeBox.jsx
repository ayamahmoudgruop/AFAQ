import React, { useRef, useState } from "react";

// الملفات جوه المحرر (زي شكل Spck): كل لغة ملف
const FILES = {
  html: "index.html",
  css: "style.css",
  js: "script.js",
};

const STARTERS = {
  html: `<h1>مرحباً</h1>
<p>عدّل الكود واضغط تشغيل</p>`,
  css: `body { font-family: sans-serif; text-align: center; }
h1 { color: #c4b5f5; }`,
  js: `document.querySelector("h1").addEventListener("click", () => {
  alert("أهلاً بيك في آفاق");
});`,
};

// هيكل صفحة جاهز للـ HTML
const SNIPPET = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>صفحتي</title>
</head>
<body>

</body>
</html>`;

const VOID_TAGS = ["br", "img", "input", "hr", "meta", "link"];
const SYMBOLS = ["<", ">", "{", "}", "/", "=", '"', "'", ";", "(", ")", ":"];

// تنسيق HTML بسيط حسب الوسوم
function formatHtml(src) {
  let indent = 0;
  const out = [];
  for (const raw of src.split("\n")) {
    const t = raw.trim();
    if (!t) {
      out.push("");
      continue;
    }
    const opens = (t.match(/<[a-zA-Z][^>]*>/g) || []).filter(
      (s) => !s.endsWith("/>") && !/^<(br|img|input|meta|link|hr)\b/i.test(s)
    ).length;
    const closes = (t.match(/<\/[a-zA-Z][^>]*>/g) || []).length;
    const net = opens - closes;
    const printIndent = Math.max(0, indent + (net < 0 ? net : 0));
    out.push("  ".repeat(printIndent) + t);
    indent = Math.max(0, indent + net);
  }
  return out.join("\n");
}

// تنسيق CSS وJS حسب الأقواس { }
function formatBraces(src) {
  let indent = 0;
  const out = [];
  for (const raw of src.split("\n")) {
    const t = raw.trim();
    if (!t) {
      out.push("");
      continue;
    }
    const opens = (t.match(/[{(\[]/g) || []).length;
    const closes = (t.match(/[})\]]/g) || []).length;
    const net = opens - closes;
    const printIndent = Math.max(0, indent + (net < 0 ? net : 0));
    out.push("  ".repeat(printIndent) + t);
    indent = Math.max(0, indent + net);
  }
  return out.join("\n");
}

export default function CodeBox() {
  const [lang, setLang] = useState("html");
  const [codes, setCodes] = useState(STARTERS);
  const [preview, setPreview] = useState(buildDoc(STARTERS));
  const [copied, setCopied] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);

  const inputRef = useRef(null);
  const gutterRef = useRef(null);
  const resultRef = useRef(null);

  const code = codes[lang];
  const setCode = (v) => setCodes((p) => ({ ...p, [lang]: v }));
  const lineCount = code.split("\n").length;

  function syncScroll() {
    if (inputRef.current && gutterRef.current) {
      gutterRef.current.scrollTop = inputRef.current.scrollTop;
    }
  }

  function insertAt(text, cursorOffset = null) {
    const el = inputRef.current;
    const start = el ? el.selectionStart : code.length;
    const end = el ? el.selectionEnd : code.length;
    const next = code.slice(0, start) + text + code.slice(end);
    setCode(next);
    const pos = start + (cursorOffset === null ? text.length : cursorOffset);
    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(pos, pos);
      }
    });
  }

  function run() {
    setPreview(buildDoc(codes));
    setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 150);
  }

  function copy() {
    if (!navigator.clipboard) return;
    navigator.clipboard
      .writeText(code)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => {});
  }

  function toggleComment() {
    const el = inputRef.current;
    if (!el) return;
    const pos = el.selectionStart;
    const lineStart = code.lastIndexOf("\n", pos - 1) + 1;
    let lineEnd = code.indexOf("\n", pos);
    if (lineEnd === -1) lineEnd = code.length;
    const line = code.slice(lineStart, lineEnd);
    let newLine;
    const pre = lang === "html" ? ["<!-- ", " -->"] : ["// ", ""];
    if (lang === "css") pre[0] = "/* ";
    if (lang === "css") pre[1] = " */";
    const t = line.trim();
    if (t.startsWith(pre[0].trim()) && (pre[1] === "" || t.endsWith(pre[1].trim()))) {
      newLine = line.replace(pre[0].trim(), "").replace(pre[1].trim(), "").replace(/^\s+/, "");
    } else {
      newLine = pre[0] + line + pre[1];
    }
    setCode(code.slice(0, lineStart) + newLine + code.slice(lineEnd));
  }

  function onKeyDown(e) {
    if (e.nativeEvent && e.nativeEvent.isComposing) return;
    if (e.key === "Unidentified" || e.keyCode === 229) return;
    if (e.key === "Tab") {
      e.preventDefault();
      insertAt("  ");
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === "/") {
      e.preventDefault();
      toggleComment();
      return;
    }
    // إغلاق الوسم تلقائي في HTML بس
    if (lang === "html" && e.key === ">" && !e.ctrlKey && !e.metaKey) {
      const el = inputRef.current;
      if (!el) return;
      const before = code.slice(0, el.selectionStart);
      const m = before.match(/<([a-zA-Z][a-zA-Z0-9-]*)[^<>]*$/);
      if (m && !VOID_TAGS.includes(m[1].toLowerCase()) && !before.endsWith("/")) {
        e.preventDefault();
        insertAt(`></${m[1]}>`, 1);
      }
    }
  }

  function format() {
    if (lang === "html") setCode(formatHtml(code));
    else setCode(formatBraces(code));
  }

  return (
    <section className="codebox-section" id="try-code">
      <div className="codebox-topbar">
        <button
          type="button"
          className={"codebox-menu-btn" + (panelOpen ? " open" : "")}
          onClick={() => setPanelOpen((v) => !v)}
          aria-label="قائمة الملفات"
          aria-expanded={panelOpen}
        >
          <span /><span /><span />
        </button>
        <span className="codebox-file-title">{FILES[lang]}</span>
      </div>

      <div className="codebox-body">
        {panelOpen && (
          <aside className="codebox-panel" aria-label="اللغات">
            {Object.keys(FILES).map((k) => (
              <button
                key={k}
                type="button"
                className={"codebox-file" + (lang === k ? " active" : "")}
                onClick={() => setLang(k)}
              >
                {FILES[k]}
              </button>
            ))}
          </aside>
        )}

        <div className="codebox-main">
          <div className="codebox-toolbar" aria-label="رموز سريعة">
            {SYMBOLS.map((s) => (
              <button key={s} type="button" className="codebox-sym" onClick={() => insertAt(s)}>
                {s}
              </button>
            ))}
            <button type="button" className="codebox-sym wide" onClick={() => insertAt("  ")}>
              Tab
            </button>
          </div>

          <div className="codebox-editor">
            <div className="codebox-gutter" ref={gutterRef} aria-hidden="true">
              {Array.from({ length: lineCount }, (_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <textarea
              ref={inputRef}
              className="codebox-input codebox-dark"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={onKeyDown}
              onScroll={syncScroll}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              wrap="off"
            />
          </div>

          <div className="codebox-tools">
            {lang === "html" && (
              <button type="button" className="codebox-tool" onClick={() => setCode(SNIPPET)}>
                هيكل صفحة جاهز
              </button>
            )}
            <button type="button" className="codebox-tool" onClick={toggleComment}>
              تعليق السطر
            </button>
            <button type="button" className="codebox-tool" onClick={format}>
              تنسيق تلقائي
            </button>
            <button type="button" className="codebox-tool" onClick={() => setCode("")}>
              امسح الكل
            </button>
          </div>

          <div className="codebox-actions">
            <button type="button" className="quiz-btn" onClick={run}>شغّل ▶</button>
            <button type="button" className="quiz-btn ghost" onClick={copy}>
              {copied ? "تم النسخ ✓" : "انسخ الكود"}
            </button>
          </div>
        </div>
      </div>

      <h2>جرّب الكود بنفسك</h2>
      <p className="codebox-hint">اكتب بأكتر من لغة (HTML وCSS وJavaScript)، والنتيجة تظهر فوراً</p>

      <p className="codebox-result-label" ref={resultRef}>النتيجة:</p>
      <iframe className="codebox-preview" title="النتيجة" sandbox="allow-scripts" srcDoc={preview} />
    </section>
  );
}

// يجمع الـ HTML والـ CSS والـ JS في صفحة واحدة للمعاينة
function buildDoc(c) {
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><style>${c.css || ""}</style></head><body>${c.html || ""}<script>${c.js || ""}<\/script></body></html>`;
}
