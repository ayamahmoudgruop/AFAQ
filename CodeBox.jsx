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



// نص الكود بدون وسوم HTML
const plain = (t) => t.replace(/<[^>]*>/g, "").trim();

// قواعد التصحيح: كل قاعدة ليها شرط ورسالة شرح
const CHECKS = {
  english: [
    { label: "حرف كبير في البداية", ok: (t) => /^[A-Z]/.test(plain(t)), msg: "الجملة لازم تبدأ بحرف كبير، زي I أو My." },
    { label: "كلمة name", ok: (t) => /\bname\b/i.test(t), msg: "استخدمي كلمة name عشان تعرّفي نفسك، زي: My name is..." },
    { label: "نقطة في الآخر", ok: (t) => /\.$/.test(plain(t)), msg: "الجملة الخبرية بتنتهي بنقطة." },
  ],
  german: [
    { label: "حرف كبير في البداية", ok: (t) => /^[A-ZÄÖÜ]/.test(plain(t)), msg: "الجملة الألمانية بتبدأ بحرف كبير، زي Ich." },
    { label: "حرف ß مش ss", ok: (t) => !/heisse/i.test(t), msg: "الكلمة الصح heiße بحرف ß، مش ss." },
    { label: "الفعل تاني كلمة", ok: (t) => /Ich\s+hei(ß|ss)e/i.test(t), msg: "في الجملة الخبرية الفعل لازم يكون تاني كلمة: Ich heiße ..." },
    { label: "نقطة في الآخر", ok: (t) => /\.$/.test(plain(t)), msg: "الجملة الخبرية بتنتهي بنقطة." },
  ],
};

// تلميح بعد محاولتين غلط
const HINTS = {
  english: "جربي تبدأي بـ My name is ثم اسمك، وخلي الجملة تنتهي بنقطة.",
  german: "جربي تبدأي بـ Ich heiße ثم اسمك، وخلي الجملة تنتهي بنقطة.",
};

// تمرين وكود مبدئي لكل قسم (اللغة الافتراضية + الكود + التعليمات)
const EXERCISES = {
  programming: {
    lang: "html",
    codes: STARTERS,
    task: "اكتب بأكتر من لغة (HTML وCSS وJavaScript)، والنتيجة تظهر فوراً",
  },
  design: {
    lang: "css",
    codes: {
      html: `<div class="card">بطاقة تصميم</div>`,
      css: `.card {\n  background: #ffffff;\n  border-radius: 16px;\n  padding: 20px;\n  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.15);\n}`,
      js: "",
    },
    task: "غيّري لون الخلفية وحجم الكارت وشكل الحواف، وشوفي الفرق",
  },
  marketing: {
    lang: "html",
    codes: {
      html: `<h1>منتجك الجديد</h1>\n<p>وصف قصير يخلي الزبون يعرف ليه يشتريه</p>\n<button>اشتري الآن</button>`,
      css: "",
      js: "",
    },
    task: "اكتبي عنوان وجملة تسويقية لمنتج من اختيارك",
  },
  data: {
    lang: "js",
    codes: {
      html: "",
      css: "",
      js: `const sales = [120, 340, 200, 510];\nconst total = sales.reduce((a, b) => a + b, 0);\ndocument.body.innerHTML = "<h2>الإجمالي: " + total + "</h2>";`,
    },
    task: "احسبي متوسط المبيعات واعرضيه بنفس الطريقة",
  },
  ai: {
    lang: "js",
    codes: {
      html: "",
      css: "",
      js: `const replies = { "مرحبا": "أهلاً بيك!", "شكرا": "العفو!" };\nfunction answer(q) {\n  return replies[q] || "مش فاهم السؤال";\n}\ndocument.body.innerHTML = "<p>" + answer("مرحبا") + "</p>";`,
    },
    task: "أضيفي رد جديد لسؤال من اختيارك، وجربي السؤال",
  },
  cyber: {
    lang: "html",
    codes: {
      html: `<form>\n  <input type="email" placeholder="الإيميل" required />\n  <button>إرسال</button>\n</form>`,
      css: "",
      js: "",
    },
    task: "جربي تبعتي الفورم من غير إيميل، وشوفي رسالة التحقق",
  },
  english: {
    lang: "html",
    codes: { html: "", css: "", js: "" },
    task: "اكتبي جملة من 3 كلمات تعرّفي فيها نفسك بالإنجليزي، ومعاها كلمة name",
  },
  german: {
    lang: "html",
    codes: { html: "", css: "", js: "" },
    task: "اكتبي جملة تعرّفي فيها نفسك بالألماني، مثلاً Ich heiße ...",
  },
};

export default function CodeBox({ track = "programming" }) {
  const exercise = EXERCISES[track] || EXERCISES.programming;
  const [lang, setLang] = useState(exercise.lang);
  const [codes, setCodes] = useState(exercise.codes);
  const [preview, setPreview] = useState(buildDoc(exercise.codes));
  const [copied, setCopied] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [results, setResults] = useState(null);
  const [attempts, setAttempts] = useState(0);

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

  function check() {
    const rules = CHECKS[track];
    if (!rules) return;
    const out = rules.map((r) => ({ label: r.label, msg: r.msg, ok: r.ok(code) }));
    setResults(out);
    setAttempts((n) => n + 1);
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

          {CHECKS[track] && (
            <div className="codebox-check">
              <button type="button" className="quiz-btn" onClick={check}>تحقق من الجملة ✓</button>
              {results && (
                <div className="check-results">
                  {results.every((r) => r.ok) ? (
                    <div className="check-item ok">ممتاز! كل حاجة صح 🎉</div>
                  ) : (
                    results.map((r, i) => (
                      <div key={i} className={"check-item " + (r.ok ? "ok" : "bad")}>
                        <strong>{r.ok ? "✓" : "✗"} {r.label}</strong>
                        {!r.ok && <span>{r.msg}</span>}
                      </div>
                    ))
                  )}
                  {attempts >= 2 && !results.every((r) => r.ok) && HINTS[track] && (
                    <div className="check-hint">💡 تلميح: {HINTS[track]}</div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="codebox-actions">
            <button type="button" className="quiz-btn" onClick={run}>شغّل ▶</button>
            <button type="button" className="quiz-btn ghost" onClick={copy}>
              {copied ? "تم النسخ ✓" : "انسخ الكود"}
            </button>
          </div>
        </div>
      </div>

      <h2>جرّب الكود بنفسك</h2>
      <p className="codebox-hint">{exercise.task}</p>

      <p className="codebox-result-label" ref={resultRef}>النتيجة:</p>
      <iframe className="codebox-preview" title="النتيجة" sandbox="allow-scripts" srcDoc={preview} />
    </section>
  );
}

// يجمع الـ HTML والـ CSS والـ JS في صفحة واحدة للمعاينة
function buildDoc(c) {
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><style>${c.css || ""}</style></head><body>${c.html || ""}<script>${c.js || ""}<\/script></body></html>`;
}
