"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { HeroSlide } from "../news-data";

const SLIDE_DURATION = 7000;

type HeroSliderProps = {
  slides: HeroSlide[];
};

export function HeroSlider({ slides }: HeroSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [loadedImages, setLoadedImages] = useState<Record<string, boolean>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const shouldPause = isHovered || isFocused;
  const activeSlide = slides[activeIndex];
  const imageIsLoaded =
    activeSlide.image === null || loadedImages[activeSlide.id] === true;
  const imageHasFailed = failedImages[activeSlide.id] === true;

  useEffect(() => {
    let isMounted = true;
    const imageLoaders: HTMLImageElement[] = [];
    slides.forEach((slide) => {
      if (!slide.image) {
        return;
      }
      const image = new window.Image();
      image.onload = () => {
        if (isMounted) {
          setLoadedImages((loaded) => ({ ...loaded, [slide.id]: true }));
        }
      };
      image.onerror = () => {
        if (isMounted) {
          console.error(`Could not load hero image: ${slide.image}`);
          setFailedImages((failed) => ({ ...failed, [slide.id]: true }));
        }
      };
      image.src = slide.image;
      imageLoaders.push(image);
    });

    return () => {
      isMounted = false;
      imageLoaders.forEach((image) => {
        image.onload = null;
        image.onerror = null;
      });
    };
  }, [slides]);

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
    if (
      slides.length < 2 ||
      shouldPause ||
      prefersReducedMotion ||
      (!imageIsLoaded && !imageHasFailed)
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % slides.length);
    }, SLIDE_DURATION);

    return () => window.clearInterval(timer);
  }, [
    imageHasFailed,
    imageIsLoaded,
    prefersReducedMotion,
    shouldPause,
    slides.length,
  ]);

  useEffect(() => {
    function selectSlideFromHash() {
      const target = window.location.hash.slice(1);
      const index = slides.findIndex((slide) => slide.id === target);
      if (index >= 0) {
        setActiveIndex(index);
      }
    }

    window.addEventListener("hashchange", selectSlideFromHash);
    selectSlideFromHash();
    return () => window.removeEventListener("hashchange", selectSlideFromHash);
  }, [slides]);

  return (
    <article
      className="lead-story"
      aria-label={`मुख्य खबर ${activeIndex + 1}: ${activeSlide.title}`}
      aria-roledescription="स्लाइड"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsFocused(true)}
      onBlurCapture={() => setIsFocused(false)}
    >
      <div
        className={`hero-image${imageIsLoaded ? " is-loaded" : ""}${imageHasFailed ? " has-failed" : ""}`}
        role="img"
        aria-label={activeSlide.imageDescription}
        style={{
          backgroundImage: activeSlide.image
            ? `linear-gradient(180deg, rgba(14, 18, 26, .12) 0%, rgba(14, 18, 26, .88) 100%), url("${activeSlide.image}")`
            : "linear-gradient(145deg, #26313d, #3e4855 55%, #29323e)",
        }}
      />
      {!imageIsLoaded && !imageHasFailed && (
        <div className="hero-loading" aria-live="polite">
          <span className="loading-pulse" />
          <span>खबर की तस्वीर लोड हो रही है</span>
        </div>
      )}
      {imageHasFailed && (
        <div className="hero-image-error">
          <span>{activeSlide.category}</span>
          <span>तस्वीर अभी उपलब्ध नहीं है</span>
        </div>
      )}
      {slides.map((slide) => (
        <span
          className="slide-anchor"
          id={slide.id}
          key={slide.id}
          aria-hidden="true"
        />
      ))}

      <Link
        className="lead-copy"
        href={activeSlide.href ?? "#latest"}
        aria-label={`पूरी खबर पढ़ें: ${activeSlide.title}`}
      >
        <span className="story-category">{activeSlide.category}</span>
        <h2>{activeSlide.title}</h2>
        <p>{activeSlide.description}</p>
      </Link>
    </article>
  );
}
