"use client";
// Scroll reveal — block screen par AANE par smooth glide chalta hai,
// upar jao ya neeche, har arrival par dobara; rukne par reset sirf tab
// hota hai jab block poori ek screen door chala jaye (koi on/off
// jhatka nahi). CSS: app/globals.css ki .reveal classes.
import { useEffect, useRef } from "react";

export default function Reveal({ children, variant = "up", delay = 0, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const enter = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) el.classList.add("is-visible"); },
      { rootMargin: "0px 0px -8% 0px" }
    );
    const exit = new IntersectionObserver(
      ([e]) => { if (!e.isIntersecting) el.classList.remove("is-visible"); },
      { rootMargin: "100% 0px 100% 0px" }
    );
    enter.observe(el); exit.observe(el);
    return () => { enter.disconnect(); exit.disconnect(); };
  }, []);
  const v = variant === "left" ? "reveal-left" : variant === "right" ? "reveal-right" : variant === "zoom" ? "reveal-zoom" : "";
  return (
    <div ref={ref} className={`reveal ${v} ${className}`} style={{ animationDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}
