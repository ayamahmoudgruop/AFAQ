import React, { useRef, useState } from "react";

const STARTER = `<h1>مرحباً</h1>
<p>عدّل الكود واضغط تشغيل</p>
<style>
  body { font-family: sans-serif; text-align: center; }
  h1 { color: #c4b5f5; }
</style>`;

// هيكل جاهز للطالب يبدأ منه
const SNIPPET = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>صفحتي</title>
  <style>
    body { font-family: sans-serif; }
  </style>
</head>
<body>
  
</body>
</html>`;

// وسوم ملهاش وسم إغلاق
const VOID_TAGS = ["br", "img", "input", "hr", "meta", "link"];

const SYMBOLS = ["<", ">", "{", "}", "/", "=", '"', "'", ";", "(", ")"];


// تنسيق تلقائي بسيط للـ HTML: يرتب المسافات حسب الوسوم المفتوحة والمقفولة
function formatCode(src) {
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

export default function CodeBox() {
  const [code, setCode] = useState(STARTER);
  const [preview, setPreview] = useState(STARTER);
  const [copied, setCopied] = useState(false);

  const inputRef = useRef(null);
  const gutterRef = useRef(null);
  const resultRef = useRef(null);
  const lineCount = code.split("\n").length;

  // الأرقام الجانبية تتحرك مع المحرر
  function syncScroll() {
    if (inputRef.current && gutterRef.current) {
      gutterRef.current.scrollTop = inputRef.current.scrollTop;
    }
  }

  // يكتب نص عند مكان المؤشر ويحرّكه للآخر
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
    setPreview(code);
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

  // تعليق/إلغاء تعليق للسطر الحالي
  function toggleComment() {
    const el = inputRef.current;
    if (!el) return;
    const pos = el.selectionStart;
    const lineStart = code.lastIndexOf("\n", pos - 1) + 1;
    let lineEnd = code.indexOf("\n", pos);
    if (lineEnd === -1) lineEnd = code.length;
    const line = code.slice(lineStart, lineEnd);
    let newLine;
    if (line.trim().startsWith("<!--") && line.trim().endsWith("-->")) {
      newLine = line.replace("<!--", "").replace("-->", "").replace(/^\s+/, "");
    } else {
      newLine = "<!-- " + line + " -->";
    }
    setCode(code.slice(0, lineStart) + newLine + code.slice(lineEnd));
  }

  function onKeyDown(e) {
    // كيبورد الموبايل (خصوصاً العربي) بيبعت أحداث مختلفة: ما نتدخلش إلا في الحالات المحددة
    if (e.nativeEvent && e.nativeEvent.isComposing) return;
    if (e.key === "Unidentified" || e.keyCode === 229) return;
    // Tab: مسافتين بدل ما المؤشر يخرج من المربع
    if (e.key === "Tab") {
      e.preventDefault();
      insertAt("  ");
      return;
    }
    // Ctrl + / : تعليق
    if ((e.ctrlKey || e.metaKey) && e.key === "/") {
      e.preventDefault();
      toggleComment();
      return;
    }
    // إغلاق الوسم تلقائي: لما تكتبي > بعد وسم مفتوح
    if (e.key === ">" && !e.ctrlKey && !e.metaKey) {
      const el = inputRef.current;
      if (!el) return;
      const before = code.slice(0, el.selectionStart);
      const m = before.match(/<([a-zA-Z][a-zA-Z0-9-]*)[^<>]*$/);
      if (m && !VOID_TAGS.includes(m[1].toLowerCase()) && !before.endsWith("/")) {
        e.preventDefault();
        const closing = `></${m[1]}>`;
        insertAt(closing, 1);
      }
    }
  }

  return (
    <section className="codebox-section" id="try-code">
      <h2>جرّب الكود بنفسك</h2>
      <p className="codebox-hint">اكتب كود الويب، والنتيجة تظهر فوراً</p>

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

      <div className="codebox-tools">
        <button type="button" className="codebox-tool" onClick={() => setCode(SNIPPET)}>
          هيكل صفحة جاهز
        </button>
        <button type="button" className="codebox-tool" onClick={toggleComment}>
          تعليق السطر
        </button>
        <button type="button" className="codebox-tool" onClick={() => setCode(formatCode(code))}>
          تنسيق تلقائي
        </button>
        <button type="button" className="codebox-tool" onClick={() => setCode("")}>
          امسح الكل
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

      <div className="codebox-actions">
        <button type="button" className="quiz-btn" onClick={run}>شغّل ▶</button>
        <button type="button" className="quiz-btn ghost" onClick={copy}>
          {copied ? "تم النسخ ✓" : "انسخ الكود"}
        </button>
      </div>

      <p className="codebox-result-label" ref={resultRef}>النتيجة:</p>
      <iframe className="codebox-preview" title="النتيجة" sandbox="allow-scripts" srcDoc={preview} />
    </section>
  );
}
