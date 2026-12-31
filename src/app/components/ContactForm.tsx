"use client";

import { useState, type FormEvent } from "react";

const contactEmail = "newsSquareanant@gmail.com";

export function ContactForm() {
  const [notice, setNotice] = useState("");

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const subject = String(formData.get("subject") ?? "").trim();
    const message = String(formData.get("message") ?? "").trim();
    const body = [
      `Name: ${name}`,
      `Email: ${email}`,
      "",
      message,
    ].join("\n");
    const mailto = `mailto:${contactEmail}?subject=${encodeURIComponent(`News Square: ${subject}`)}&body=${encodeURIComponent(body)}`;

    setNotice(
      "Your email app should open with your message. If it does not, email us directly at newsSquareanant@gmail.com.",
    );
    window.location.href = mailto;
  }

  return (
    <form className="contact-form" onSubmit={submitMessage}>
      <div className="contact-field">
        <label htmlFor="contact-name">Name</label>
        <input
          id="contact-name"
          name="name"
          type="text"
          autoComplete="name"
          maxLength={100}
          required
        />
      </div>
      <div className="contact-field">
        <label htmlFor="contact-email">Email</label>
        <input
          id="contact-email"
          name="email"
          type="email"
          autoComplete="email"
          maxLength={190}
          required
        />
      </div>
      <div className="contact-field">
        <label htmlFor="contact-subject">Subject</label>
        <input
          id="contact-subject"
          name="subject"
          type="text"
          maxLength={120}
          required
        />
      </div>
      <div className="contact-field">
        <label htmlFor="contact-message">Message</label>
        <textarea
          id="contact-message"
          name="message"
          rows={6}
          maxLength={2000}
          required
        />
      </div>
      <button className="contact-submit" type="submit">
        Send Message <span aria-hidden="true">→</span>
      </button>
      {notice && <p className="contact-form-notice" role="status">{notice}</p>}
    </form>
  );
}
