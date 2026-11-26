"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { addComment, deleteComment, rateReport, toggleUpvote } from "@/app/actions/engagement";
import { btn, field } from "@/components/ui";

// ---------- Dukungan ----------

function UpvoteInner({ count, active }: { count: number; active: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      aria-pressed={active}
      className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition disabled:opacity-60 ${
        active ? "border-brand-500 bg-brand-50 text-brand-800" : "border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50"
      }`}
    >
      <svg viewBox="0 0 24 24" className="size-4" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
        <path d="M7 10v11H3V10zM7 10l4-8a3 3 0 0 1 3 3v4h6a2 2 0 0 1 2 2.3l-1.4 8A2 2 0 0 1 18.6 21H7" />
      </svg>
      {active ? "Kamu mendukung" : "Saya juga mengalami ini"}
      <span className={`rounded-md px-1.5 text-xs ${active ? "bg-brand-100" : "bg-neutral-100"}`}>{count}</span>
    </button>
  );
}

export function UpvoteButton({
  reportId,
  count,
  active,
  mode,
}: {
  reportId: number;
  count: number;
  active: boolean;
  mode: "can-vote" | "owner" | "guest";
}) {
  if (mode === "guest") {
    return (
      <Link href="/masuk" className={btn({ variant: "secondary", size: "sm" })}>
        Masuk untuk mendukung · {count}
      </Link>
    );
  }
  if (mode === "owner") {
    return <span className="inline-flex items-center rounded-xl bg-neutral-100 px-3.5 py-2 text-sm font-medium text-neutral-700">{count} warga ikut mendukung</span>;
  }
  return (
    <form action={toggleUpvote}>
      <input type="hidden" name="reportId" value={reportId} />
      <UpvoteInner count={count} active={active} />
    </form>
  );
}

// ---------- Aksi ringkas untuk feed ----------

const ACTION_CLS =
  "group relative z-10 inline-flex min-h-10 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium transition-colors";

function ThumbIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
      <path d="M7 10v11H3V10zM7 10l4-8a3 3 0 0 1 3 3v4h6a2 2 0 0 1 2 2.3l-1.4 8A2 2 0 0 1 18.6 21H7" />
    </svg>
  );
}

function CompactUpvoteInner({ count, active }: { count: number; active: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      aria-pressed={active}
      aria-label={active ? `Batalkan dukungan, ${count} dukungan` : `Dukung laporan ini, ${count} dukungan`}
      className={`${ACTION_CLS} disabled:opacity-60 ${active ? "text-brand-700 hover:bg-brand-50" : "text-ink-subtle hover:bg-brand-50 hover:text-brand-700"}`}
    >
      <ThumbIcon filled={active} />
      <span className="tabular-nums">{count}</span>
    </button>
  );
}

/** Tombol dukungan kecil (ikon + angka) untuk daftar laporan bergaya feed. */
export function FeedUpvote({ reportId, count, active, mode }: { reportId: number; count: number; active: boolean; mode: "can-vote" | "owner" | "guest" }) {
  if (mode === "guest") {
    return (
      <Link href="/masuk" aria-label={`Masuk untuk mendukung, ${count} dukungan`} className={`${ACTION_CLS} text-ink-subtle hover:bg-brand-50 hover:text-brand-700`}>
        <ThumbIcon filled={false} />
        <span className="tabular-nums">{count}</span>
      </Link>
    );
  }
  if (mode === "owner") {
    return (
      <span className={`${ACTION_CLS} text-ink-subtle`} title="Dukungan untuk laporanmu">
        <ThumbIcon filled={false} />
        <span className="tabular-nums">{count}</span>
        <span className="sr-only">dukungan</span>
      </span>
    );
  }
  return (
    <form action={toggleUpvote} className="relative z-10">
      <input type="hidden" name="reportId" value={reportId} />
      <CompactUpvoteInner count={count} active={active} />
    </form>
  );
}

/** Bagikan tautan laporan: pakai menu bagikan bawaan HP, atau salin tautan di desktop. */
export function ShareButton({ path, title }: { path: string; title: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = new URL(path, window.location.origin).toString();
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // dibatalkan pengguna
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Salin tautan laporan:", url);
    }
  }

  return (
    <button type="button" onClick={share} aria-label="Bagikan laporan" className={`${ACTION_CLS} text-ink-subtle hover:bg-sky-50 hover:text-sky-700`}>
      <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
      </svg>
      <span role="status" className={copied ? "text-xs" : "sr-only"}>{copied ? "Tautan disalin" : ""}</span>
    </button>
  );
}

// ---------- Komentar ----------

export function CommentForm({ reportId }: { reportId: number }) {
  const [state, action, pending] = useActionState(addComment, undefined);
  const [body, setBody] = useState("");
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state?.ok) setBody("");
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("reportId", String(reportId));
    fd.set("body", body);
    startTransition(() => action(fd));
  }

  const err = state?.errors?.body?.[0] ?? state?.error;
  return (
    <form onSubmit={submit} className="space-y-2">
      <label htmlFor="comment" className="sr-only">Tulis komentar</label>
      <textarea
        id="comment"
        rows={3}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={1000}
        placeholder="Tambahkan informasi, misalnya kondisi terbaru di lokasi."
        className={field({ size: "sm" })}
      />
      <div className="flex items-center justify-between gap-3">
        <p className={`text-sm ${err ? "text-red-600" : "text-brand-700"}`} role={err ? "alert" : "status"}>{err ?? state?.ok ?? ""}</p>
        <button disabled={pending || body.trim().length < 2} className={btn({ size: "sm" })}>
          {pending ? "Mengirim…" : "Kirim komentar"}
        </button>
      </div>
    </form>
  );
}

export function DeleteCommentButton({ commentId }: { commentId: number }) {
  return (
    <form
      action={deleteComment}
      onSubmit={(e) => {
        if (!confirm("Hapus komentar ini?")) e.preventDefault();
      }}
    >
      <input type="hidden" name="commentId" value={commentId} />
      <button className="text-xs font-medium text-neutral-400 hover:text-red-600">Hapus</button>
    </form>
  );
}

// ---------- Penilaian ----------

const LABELS = ["", "Sangat kecewa", "Kurang puas", "Cukup", "Puas", "Sangat puas"];

export function Stars({ score, size = "size-5" }: { score: number; size?: string }) {
  return (
    <span className="inline-flex" aria-label={`${score} dari 5 bintang`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 20 20" className={`${size} ${i <= score ? "text-accent-400" : "text-neutral-200"}`} fill="currentColor" aria-hidden>
          <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.9z" />
        </svg>
      ))}
    </span>
  );
}

export function RatingForm({ reportId }: { reportId: number }) {
  const [state, action, pending] = useActionState(rateReport, undefined);
  const [score, setScore] = useState(0);
  const [hover, setHover] = useState(0);
  const [review, setReview] = useState("");
  const shown = hover || score;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("reportId", String(reportId));
    fd.set("score", String(score));
    fd.set("review", review);
    startTransition(() => action(fd));
  }

  const err = state?.errors?.score?.[0] ?? state?.errors?.review?.[0] ?? state?.error;
  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex items-center gap-3" role="radiogroup" aria-label="Nilai penanganan" onMouseLeave={() => setHover(0)}>
        <div className="flex">
          {[1, 2, 3, 4, 5].map((i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={score === i}
              aria-label={`${i} bintang`}
              onMouseEnter={() => setHover(i)}
              onClick={() => setScore(i)}
              className="p-0.5"
            >
              <svg viewBox="0 0 20 20" className={`size-8 transition ${i <= shown ? "text-accent-400" : "text-neutral-200"}`} fill="currentColor" aria-hidden>
                <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.9z" />
              </svg>
            </button>
          ))}
        </div>
        <span className="text-sm font-medium text-neutral-700">{LABELS[shown]}</span>
      </div>
      <textarea
        rows={2}
        value={review}
        onChange={(e) => setReview(e.target.value)}
        maxLength={500}
        placeholder="Ulasan singkat (opsional)"
        aria-label="Ulasan"
        className={field({ size: "sm" })}
      />
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-red-600" role="alert">{err ?? ""}</p>
        <button disabled={pending || score === 0} className={btn({ size: "sm" })}>
          {pending ? "Mengirim…" : "Kirim penilaian"}
        </button>
      </div>
    </form>
  );
}
