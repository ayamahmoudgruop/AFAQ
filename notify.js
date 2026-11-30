import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase.js";

// يسجّل إشعار لمستخدم معيّن (uid) من المستخدم الحالي (by)
export function notify(uid, { type, text, link }) {
  if (!uid) return Promise.resolve();
  return addDoc(collection(db, "notifications"), {
    uid,
    by: window.__afaqUid || "",
    type: type || "info",
    text: text || "",
    link: link || "#/",
    read: false,
    createdAt: serverTimestamp(),
  }).catch(() => {});
}
