"use client";

import { useState } from "react";

type ShareNewsProps = {
  title: string;
  url: string;
};

export function ShareNews({ title, url }: ShareNewsProps) {
  const [status, setStatus] = useState("");
  const encodedUrl = encodeURIComponent(url);
  const encodedMessage = encodeURIComponent(`${title}\n${url}`);
  const links = [
    {
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    },
    {
      label: "WhatsApp",
      href: `https://api.whatsapp.com/send?text=${encodedMessage}`,
    },
    {
      label: "X",
      href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodedUrl}`,
    },
    {
      label: "LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    },
  ];

  async function shareWithOtherApps() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: title, url });
        setStatus("शेयर पूरा हुआ।");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setStatus("शेयर मेन्यू नहीं खुला। नीचे से लिंक कॉपी करें।");
        return;
      }
    }

    await copyLink();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("लिंक कॉपी हो गया। इसे Instagram या किसी ऐप में पेस्ट करें।");
    } catch {
      setStatus("लिंक कॉपी नहीं हो सका। ब्राउज़र की अनुमति जांचें।");
    }
  }

  return (
    <section className="article-share" aria-label="खबर साझा करें">
      <div>
        <h2>यह खबर साझा करें</h2>
        <p>Instagram के लिए लिंक कॉपी करें या अपने डिवाइस का शेयर मेन्यू खोलें।</p>
      </div>
      <div className="article-share-actions">
        {links.map((link) => (
          <a
            href={link.href}
            key={link.label}
            rel="noopener noreferrer"
            target="_blank"
          >
            {link.label}
          </a>
        ))}
        <button type="button" onClick={shareWithOtherApps}>
          मोबाइल शेयर मेन्यू
        </button>
        <button className="article-share-copy" type="button" onClick={copyLink}>
          लिंक कॉपी करें
        </button>
      </div>
      <p className="article-share-status" aria-live="polite">
        {status}
      </p>
    </section>
  );
}
