"use client";

import { useState } from "react";
import type { FocusEvent, FormEvent } from "react";

export type SearchItem = {
  title: string;
  category: string;
  href: string;
};

type NewsSearchProps = {
  items: SearchItem[];
};

export function NewsSearch({ items }: NewsSearchProps) {
  const [query, setQuery] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const normalizedQuery = query.trim().toLocaleLowerCase("hi");
  const results = normalizedQuery
    ? items
        .filter((item) =>
          `${item.title} ${item.category}`
            .toLocaleLowerCase("hi")
            .includes(normalizedQuery),
        )
        .slice(0, 5)
    : [];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (results[0]) {
      window.location.href = results[0].href;
      setIsFocused(false);
    }
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (
      !(event.relatedTarget instanceof Node) ||
      !event.currentTarget.contains(event.relatedTarget)
    ) {
      setIsFocused(false);
    }
  }

  const showResults = isFocused && normalizedQuery.length > 0;

  return (
    <div className="search-wrap" onBlur={handleBlur}>
      <form className="search-form" role="search" onSubmit={handleSubmit}>
        <label className="visually-hidden" htmlFor="news-search">
          खबर खोजें
        </label>
        <input
          id="news-search"
          type="search"
          autoComplete="off"
          placeholder="खबर खोजें..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => setIsFocused(true)}
          aria-autocomplete="list"
          aria-controls={showResults ? "news-search-results" : undefined}
        />
        <button className="search-button" type="submit" aria-label="खोजें">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="10.8" cy="10.8" r="6.3" />
            <path d="m16 16 4.1 4.1" />
          </svg>
        </button>
      </form>
      {showResults && (
        <div
          className="search-results"
          id="news-search-results"
          aria-live="polite"
        >
          {results.length > 0 ? (
            <ul>
              {results.map((item) => (
                <li key={`${item.href}-${item.title}`}>
                  <a
                    href={item.href}
                    onClick={() => setIsFocused(false)}
                  >
                    <span>{item.category}</span>
                    <strong>{item.title}</strong>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="search-empty">इस खोज से जुड़ी कोई खबर नहीं मिली।</p>
          )}
        </div>
      )}
    </div>
  );
}
