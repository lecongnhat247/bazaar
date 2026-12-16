"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { discountPercent } from "@/lib/merchandising";
import { money } from "@/lib/money";
import styles from "@/app/shop.module.css";

type Slide = {
  id: string;
  name: string;
  description?: string | null;
  price: number | string;
  compareAtPrice?: number | string | null;
  currency: string;
  brand?: string | null;
  images?: { url: string; altText?: string | null }[];
};

export function HeroSlider() {
  const [slides, setSlides] = useState<Slide[]>([]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/products?size=5&sort=createdAt&direction=desc", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          return;
        }
        const body = (await response.json()) as { items?: Slide[] };
        setSlides(body.items ?? []);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (paused || slides.length < 2) {
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const handle = window.setInterval(() => {
      setIndex((current) => (current + 1) % slides.length);
    }, 5000);
    return () => window.clearInterval(handle);
  }, [paused, slides.length]);

  if (slides.length === 0) {
    return null;
  }

  const slide = slides[index] ?? slides[0];
  const image = slide.images?.[0];
  const percent = discountPercent(slide.price, slide.compareAtPrice);

  function step(delta: number) {
    setIndex((current) => (current + delta + slides.length) % slides.length);
  }

  return (
    <section
      className={styles.slider}
      aria-roledescription="carousel"
      aria-label="Featured products"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setPaused(false);
        }
      }}
    >
      <article className={styles.slide}>
        {image?.url ? (
          <img className={styles.sliderPhoto} src={image.url} alt={image.altText || slide.name} />
        ) : (
          <div className={styles.sliderPhoto} aria-hidden="true">{slide.name.slice(0, 1)}</div>
        )}
        <div>
          <p className={styles.sliderKicker}>
            {slide.brand ? slide.brand : "Featured"}
            {percent != null ? ` · ${percent}% off` : ""}
          </p>
          <h2>{slide.name}</h2>
          {slide.description ? <p className={styles.sliderLede}>{slide.description}</p> : null}
          <p className={styles.sliderPrice}>{money(slide.price, slide.currency)}</p>
          <Link className={styles.sliderLink} href={`/products/${slide.id}`}>View product</Link>
        </div>
      </article>
      {slides.length > 1 ? (
        <div className={styles.sliderControls}>
          <button className={styles.sliderButton} type="button" onClick={() => step(-1)}>Previous</button>
          <div className={styles.dots} role="tablist" aria-label="Featured products">
            {slides.map((item, dot) => (
              <button
                key={item.id}
                className={styles.dot}
                type="button"
                role="tab"
                aria-label={`Show ${item.name}`}
                aria-selected={dot === index}
                onClick={() => setIndex(dot)}
              />
            ))}
          </div>
          <button className={styles.sliderButton} type="button" onClick={() => step(1)}>Next</button>
        </div>
      ) : null}
    </section>
  );
}
