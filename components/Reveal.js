"use client";
// Scroll reveal — ORIGINAL preview design (down-only, 0% start):
//  • .reveal ka CSS start state HIDDEN hai (opacity 0 + variant offset),
//    is liye koi block animation se pehle ek pal ke liye bhi visible
//    ho kar vanish nahi hota.
//  • Ek shared passive scroll listener page ki direction track karta hai.
//  • ENTER observer (root bottom −8%): block ki top asal mein screen
//    mein aane par hi fire hota hai — scroll DOWN par mode "anim"
//    (.is-visible, glide hidden state se chalta hai); scroll UP par
//    mode "rest" (.is-shown, poora visible, BINA kisi animation ke).
//  • EXIT observer (root ±100% expanded): block ko sirf tab hidden
//    reset karta hai jab wo poori ek screen door ho — taake agla
//    DOWNWARD arrival glide dobara chala sake, aur rukne par kabhi
//    on/off strobing na ho.
//  • Operability guard: hidden block ke andar kisi control par tap /
//    focus aate hi block foran fully shown ho jata hai.
import { useEffect, useRef, useState } from "react";

let revealScrollDir = "down";
let revealLastY = 0;
let revealDirListening = false;
function trackRevealScrollDir() {
  if (revealDirListening || typeof window === "undefined") return;
  revealDirListening = true;
  revealLastY = window.scrollY;
  window.addEventListener(
    "scroll",
    () => {
      const y = window.scrollY;
      if (y > revealLastY + 2) revealScrollDir = "down";
      else if (y < revealLastY - 2) revealScrollDir = "up";
      revealLastY = y;
    },
    { passive: true }
  );
}

export default function Reveal({ children, variant = "up", delay = 0, className = "" }) {
  const ref = useRef(null);
  // "wait" = hidden (CSS start state); "anim" = glide (scrolling DOWN);
  // "rest" = shown, no animation (met while scrolling UP).
  const [mode, setMode] = useState("wait");
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    trackRevealScrollDir();
    if (typeof IntersectionObserver === "undefined") {
      setMode("rest");
      return;
    }
    const enterObs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setMode(revealScrollDir === "down" ? "anim" : "rest");
        }
      },
      { threshold: 0, rootMargin: "0px 0px -8% 0px" }
    );
    const exitObs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) setMode("wait");
        }
      },
      { threshold: 0, rootMargin: "100% 0px 100% 0px" }
    );
    enterObs.observe(el);
    exitObs.observe(el);
    return () => { enterObs.disconnect(); exitObs.disconnect(); };
  }, []);
  const variantClass =
    variant === "left" ? " reveal-left" : variant === "right" ? " reveal-right" : variant === "zoom" ? " reveal-zoom" : "";
  const showNow = () => { if (mode === "wait") setMode("rest"); };
  return (
    <div
      ref={ref}
      onFocusCapture={showNow}
      onPointerDownCapture={showNow}
      className={`reveal${variantClass}${mode === "anim" ? " is-visible" : mode === "rest" ? " is-shown" : ""} ${className}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}
