"use client";

import { useEffect } from "react";

export function HomepageMotion() {
  useEffect(() => {
    const page = document.querySelector(".homepage");
    if (!page || typeof IntersectionObserver !== "function") return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (target.hasAttribute("data-page-start")) {
          page.toggleAttribute("data-scrolled", !isIntersecting);
        } else if (isIntersecting) {
          observer.unobserve(target);
          if (reducedMotion.matches || target.matches(":target, :focus-within")) continue;
          // Land directly on a linked heading. Cards further down can still reveal.
          if (target.closest("section:target") && (target.matches("h2") || target.querySelector("h2"))) continue;

          target.setAttribute("data-entered", "");
        }
      }
    });

    page.querySelectorAll("[data-page-start], [data-reveal]").forEach((element) => {
      observer.observe(element);
    });
    return () => observer.disconnect();
  }, []);

  return null;
}
