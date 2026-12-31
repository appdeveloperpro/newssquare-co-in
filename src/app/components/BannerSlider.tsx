"use client";

import { useEffect, useState } from "react";
import type { BannerImage } from "../lib/news";

export function BannerSlider({ slides }: { slides: BannerImage[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    const updatePreference = () =>
      setPrefersReducedMotion(motionPreference.matches);

    updatePreference();
    motionPreference.addEventListener("change", updatePreference);
    return () =>
      motionPreference.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    if (slides.length < 2 || isPaused || prefersReducedMotion) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isPaused, prefersReducedMotion, slides.length]);

  if (slides.length === 0) {
    return (
      <div className="banner-slider-empty">
        <span>बैनर जल्द ही यहां दिखाई देंगे।</span>
      </div>
    );
  }

  function moveSlide(direction: number) {
    setActiveIndex((index) => (index + direction + slides.length) % slides.length);
  }

  return (
    <div
      className="banner-slider"
      role="region"
      aria-label="Hotel Ashoka banner"
      aria-roledescription="carousel"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
    >
      {slides.map((slide, index) => (
        <div
          className={`banner-slide${index === activeIndex ? " is-active" : ""}`}
          role="img"
          aria-label={slide.title}
          aria-hidden={index !== activeIndex}
          key={slide.id}
          style={{ backgroundImage: `url("${slide.imageUrl}")` }}
        />
      ))}
      {slides.length > 1 && (
        <>
          <button
            className="banner-slider-control previous"
            type="button"
            aria-label="पिछला बैनर"
            onClick={() => moveSlide(-1)}
          >
            ‹
          </button>
          <button
            className="banner-slider-control next"
            type="button"
            aria-label="अगला बैनर"
            onClick={() => moveSlide(1)}
          >
            ›
          </button>
        </>
      )}
    </div>
  );
}
