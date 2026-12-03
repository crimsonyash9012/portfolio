"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import styles from "./ActionLink.module.scss";

export function CopyEmail({ email, className }: { email: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      const input = document.createElement("input");
      input.value = email;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };
  return (
    <button type="button" onClick={copy} className={`${styles.action} ${styles.line} ${className ?? ""}`}>
      <span className={styles.label} style={{ position: "relative", display: "inline-block", minWidth: "8.5em" }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={copied ? "copied" : "copy"}
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -10, opacity: 0 }}
            transition={{ duration: 0.18 }}
            style={{ display: "inline-block" }}
          >
            {copied ? "Email copied" : "Copy email"}
          </motion.span>
        </AnimatePresence>
      </span>
      <span className={styles.arrow} aria-hidden="true">
        {copied ? "✓" : "⧉"}
      </span>
      <span className="sr-only" aria-live="polite">
        {copied ? `${email} copied to clipboard` : ""}
      </span>
    </button>
  );
}
