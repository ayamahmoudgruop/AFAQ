import React, { useEffect, useRef, useState } from "react";

// الملفات جوه المحرر (زي شكل Spck): كل لغة ملف
const FILES = {
  html: "index.html",
  css: "style.css",
  js: "script.js",
  python: "main.py",
  sql: "query.sql",
};

// لغات الويب بتتجمع في صفحة واحدة، وبايثون وSQL بيتشغلوا ويظهر ناتجهم
const WEB = ["html", "css", "js"];
const STORE_KEY = "afaq-codebox";

const STARTERS = {
  html: `<h1>مرحباً</h1>
<p>عدّل الكود واضغط تشغيل</p>`,
  css: `body { font-family: sans-serif; text-align: center; }
h1 { color: #c4b5f5; }`,
  js: `document.querySelector("h1").addEventListener("click", () => {
  alert("أهلاً بيك في آفاق");
});`,
  python: `# أول برنامج بايثون
name = "آفاق"
print("أهلاً بيك في", name)

# حلقة تكرار
for i in range(1, 4):
    print("الرقم", i)

# دالة بسيطة
def square(n):
    return n * n

print("مربع 5 =", square(5))`,
  sql: `CREATE TABLE students (id INTEGER, name TEXT, score INTEGER);
INSERT INTO students VALUES (1, 'سارة', 90);
INSERT INTO students VALUES (2, 'أحمد', 75);
INSERT INTO students VALUES (3, 'منى', 85);

SELECT name, score FROM students WHERE score >= 80 ORDER BY score DESC;`,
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

// رموز سريعة لكل لغة (النص العادي يتكتب زي ما هو، و{ t, c } يحط المؤشر في مكان c)
const SYMBOLS = {
  html: ["<", ">", "</", "/>", "/", "=", '"', "'", "!", "-", "&", "#", ";"],
  css: ["{", "}", ":", ";", "(", ")", "#", ".", ",", "%", '"', "'", "-", "!", "*", ">"],
  js: [
    "{", "}", "(", ")", "[", "]", ";", "=", "=>", "===", '"', "'", "`",
    { t: "${}", c: 2 }, ":", ",", ".", "!", "&&", "||", "<", ">", "+", "?",
  ],
  python: [
    "(", ")", "[", "]", "{", "}", ":", "=", "==", "!=", '"', "'", "#", ",", ".",
    "+", "-", "*", "/", "<", ">",
    { t: "print()", c: 6 }, "def ", "if ", "else:", "for ", "in ", { t: "range()", c: 6 }, "return ",
  ],
  sql: [
    "(", ")", ",", ";", "*", "=", "'", ".", "<", ">", "%",
    "SELECT ", "FROM ", "WHERE ", "INSERT INTO ", "VALUES ", "CREATE TABLE ", "ORDER BY ", "UPDATE ", "DELETE FROM ",
  ],
};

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

/* ---------- تحميل بايثون وSQL (من CDN، أول مرة بس) ---------- */

const PYODIDE_URL = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
let pyodidePromise = null;

function getPyodide() {
  if (!pyodidePromise) {
    pyodidePromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = PYODIDE_URL + "pyodide.js";
      s.onload = () => window.loadPyodide({ indexURL: PYODIDE_URL }).then(resolve, reject);
      s.onerror = () => {
        s.remove();
        reject(new Error("تعذر تحميل بايثون. اتأكد من النت وحاول تاني."));
      };
      document.head.appendChild(s);
    }).catch((e) => {
      pyodidePromise = null;
      throw e;
    });
  }
  return pyodidePromise;
}

async function runPython(code) {
  const py = await getPyodide();
  let out = "";
  py.setStdout({ batched: (t) => { out += t + "\n"; } });
  py.setStderr({ batched: (t) => { out += t + "\n"; } });
  // input() بتفتح نافذة صغيرة يكتب فيها الطالب القيمة
  py.setStdin({
    stdin: () => {
      const v = window.prompt("اكتب القيمة:");
      return v === null ? "" : v;
    },
  });
  // مساحة أسماء جديدة في كل تشغيل، فالمتغيرات القديمة ماتفضلش
  const ns = py.globals.get("dict")();
  try {
    await py.runPythonAsync(code, { globals: ns });
    return { ok: true, text: out };
  } catch (e) {
    return { ok: false, text: out + String((e && e.message) || e) };
  } finally {
    ns.destroy();
  }
}

const SQLJS_URL = "https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/";
let sqlPromise = null;

function getSql() {
  if (!sqlPromise) {
    sqlPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = SQLJS_URL + "sql-wasm.js";
      s.onload = () => window.initSqlJs({ locateFile: (f) => SQLJS_URL + f }).then(resolve, reject);
      s.onerror = () => {
        s.remove();
        reject(new Error("تعذر تحميل SQL. اتأكد من النت وحاول تاني."));
      };
      document.head.appendChild(s);
    }).catch((e) => {
      sqlPromise = null;
      throw e;
    });
  }
  return sqlPromise;
}

async function runSql(code) {
  const SQL = await getSql();
  const db = new SQL.Database(); // قاعدة بيانات جديدة في كل تشغيل
  try {
    return { ok: true, tables: db.exec(code) };
  } catch (e) {
    return { ok: false, text: String((e && e.message) || e) };
  } finally {
    db.close();
  }
}

/* ---------- عرض ناتج بايثون وSQL ---------- */

const outBox = {
  background: "#1e1e2e",
  color: "#e6e6f0",
  borderRadius: 12,
  padding: "12px 14px",
  direction: "ltr",
  textAlign: "left",
  fontFamily: "ui-monospace, Menlo, Consolas, monospace",
  fontSize: 14,
  lineHeight: 1.6,
  overflowX: "auto",
  minHeight: 80,
  whiteSpace: "pre-wrap",
  margin: 0,
};
const msgBox = { ...outBox, direction: "rtl", textAlign: "right", fontFamily: "inherit" };
const cellStyle = { border: "1px solid #44445a", padding: "6px 10px", whiteSpace: "nowrap" };

function OutputPanel({ data }) {
  if (!data) return <div style={msgBox}>اضغط «شغّل» وشوف النتيجة هنا.</div>;
  if (data.status === "loading") {
    return <div style={msgBox}>جاري التشغيل... أول مرة بيتحمّل البرنامج وده ممكن ياخد شوية.</div>;
  }
  if (!data.ok) return <pre style={{ ...outBox, color: "#ff9b9b" }}>{data.text}</pre>;
  if (data.tables) {
    if (data.tables.length === 0) return <div style={msgBox}>اتنفّذ بنجاح (مفيش نتائج تتعرض).</div>;
    return (
      <div style={{ ...outBox, whiteSpace: "normal" }}>
        {data.tables.map((t, ti) => (
          <table key={ti} style={{ borderCollapse: "collapse", marginBottom: 12 }}>
            <thead>
              <tr>
                {t.columns.map((c, ci) => (
                  <th key={ci} style={{ ...cellStyle, background: "#2b2b40" }}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.values.map((row, ri) => (
                <tr key={ri}>
                  {row.map((v, vi) => (
                    <td key={vi} style={cellStyle}>{v === null ? "NULL" : String(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    );
  }
  if (!data.text.trim()) return <div style={msgBox}>اتشغّل البرنامج (مفيش حاجة اتطبعت).</div>;
  return <pre style={outBox}>{data.text}</pre>;
}

/* ---------- حفظ الكود تلقائي على الجهاز ---------- */

function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
    const merged = { ...STARTERS };
    Object.keys(STARTERS).forEach((k) => {
      if (typeof saved[k] === "string") merged[k] = saved[k];
    });
    return merged;
  } catch (e) {
    return { ...STARTERS };
  }
}

export default function CodeBox() {
  const [lang, setLang] = useState("html");
  const [codes, setCodes] = useState(loadSaved);
  const [preview, setPreview] = useState(() => buildDoc(codes));
  const [outputs, setOutputs] = useState({});
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  const inputRef = useRef(null);
  const gutterRef = useRef(null);
  const resultRef = useRef(null);

  const code = codes[lang];
  const isWeb = WEB.includes(lang);
  const setCode = (v) => setCodes((p) => ({ ...p, [lang]: v }));
  const lineCount = code.split("\n").length;
  const tabText = lang === "python" ? "    " : "  ";

  useEffect(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(codes));
    } catch (e) {}
  }, [codes]);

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

  function scrollToResult() {
    setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 150);
  }

  async function run() {
    if (isWeb) {
      setPreview(buildDoc(codes));
      scrollToResult();
      return;
    }
    const current = lang;
    setBusy(true);
    setOutputs((o) => ({ ...o, [current]: { status: "loading" } }));
    scrollToResult();
    try {
      const r = current === "python" ? await runPython(codes.python) : await runSql(codes.sql);
      setOutputs((o) => ({ ...o, [current]: r }));
    } catch (e) {
      setOutputs((o) => ({ ...o, [current]: { ok: false, text: (e && e.message) || String(e) } }));
    }
    setBusy(false);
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

  // تنزيل المشروع: صفحة ويب واحدة للغات الويب، أو ملف اللغة نفسها
  function download() {
    let name = FILES[lang];
    let text = code;
    let type = "text/plain";
    if (isWeb) {
      name = "index.html";
      text = buildDoc(codes);
      type = "text/html";
    }
    const blob = new Blob([text], { type: type + ";charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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
    let pre;
    if (lang === "html") pre = ["<!-- ", " -->"];
    else if (lang === "css") pre = ["/* ", " */"];
    else if (lang === "python") pre = ["# ", ""];
    else if (lang === "sql") pre = ["-- ", ""];
    else pre = ["// ", ""];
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
      insertAt(tabText);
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
          aria-label="قائمة اللغات"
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
                onClick={() => {
                  setLang(k);
                  setPanelOpen(false);
                }}
              >
                {FILES[k]}
              </button>
            ))}
          </aside>
        )}

        <div className="codebox-main">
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

          <div className="codebox-toolbar" aria-label="رموز سريعة">
            {(SYMBOLS[lang] || SYMBOLS.js).map((s) => {
              const text = typeof s === "string" ? s : s.t;
              const cur = typeof s === "string" ? null : s.c;
              return (
                <button key={text} type="button" className="codebox-sym" onClick={() => insertAt(text, cur)}>
                  {text}
                </button>
              );
            })}
            <button type="button" className="codebox-sym wide" onClick={() => insertAt(tabText)}>
              Tab
            </button>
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
            {isWeb && (
              <button type="button" className="codebox-tool" onClick={format}>
                تنسيق تلقائي
              </button>
            )}
            <button type="button" className="codebox-tool" onClick={() => setCode("")}>
              امسح الكل
            </button>
          </div>

          <div className="codebox-actions">
            <button type="button" className="quiz-btn" onClick={run} disabled={busy}>
              {busy ? "بيشتغل..." : "شغّل ▶"}
            </button>
            <button type="button" className="quiz-btn ghost" onClick={copy}>
              {copied ? "تم النسخ ✓" : "انسخ الكود"}
            </button>
            <button type="button" className="quiz-btn ghost" onClick={download}>
              {isWeb ? "نزّل المشروع" : "نزّل الملف"}
            </button>
          </div>
        </div>
      </div>

      <h2>جرّب الكود بنفسك</h2>
      <p className="codebox-hint">
        اكتب بأكتر من لغة (HTML وCSS وJavaScript وPython وSQL)، والنتيجة تظهر قدامك. اضغط ☰ فوق لتغيير اللغة.
      </p>

      <p className="codebox-result-label" ref={resultRef}>النتيجة:</p>
      {isWeb ? (
        <iframe className="codebox-preview" title="النتيجة" sandbox="allow-scripts" srcDoc={preview} />
      ) : (
        <OutputPanel data={outputs[lang]} />
      )}
    </section>
  );
}

// يجمع الـ HTML والـ CSS والـ JS في صفحة واحدة للمعاينة
function buildDoc(c) {
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><style>${c.css || ""}</style></head><body>${c.html || ""}<script>${c.js || ""}<\/script></body></html>`;
}
