"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { assignReport, changeStatus, setReportVisibility, type StaffFormState } from "@/app/actions/staff";
import { compressImage } from "@/lib/image-client";
import { NEXT_STATUS, NOTE_REQUIRED, PROOF_REQUIRED, STATUS_ACTION, type StatusCode } from "@/lib/status";

type Officer = { id: number; name: string };

function Feedback({ state }: { state: StaffFormState }) {
  if (state?.ok) return <p role="status" className="rounded-lg bg-brand-50 px-3 py-2 text-sm font-medium text-brand-700">{state.ok}</p>;
  if (state?.error) return <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{state.error}</p>;
  return null;
}

const box = "rounded-2xl border border-black/5 bg-white p-5 shadow-sm";
const inputCls =
  "block w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100";

function StatusForm({ reportId, statusCode }: { reportId: number; statusCode: StatusCode }) {
  const [state, action, pending] = useActionState(changeStatus, undefined);
  const [to, setTo] = useState<StatusCode | null>(null);
  const [note, setNote] = useState("");
  const [proofs, setProofs] = useState<{ file: File; url: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [handled, setHandled] = useState(state);
  const fileInput = useRef<HTMLInputElement>(null);

  // Setelah berhasil, kosongkan form (pola "adjust state saat nilai berubah").
  if (state !== handled) {
    setHandled(state);
    if (state?.ok) {
      setTo(null);
      setNote("");
      setProofs([]);
    }
  }

  const options = NEXT_STATUS[statusCode];
  if (options.length === 0) {
    return (
      <div className={box}>
        <h2 className="font-semibold text-neutral-900">Status laporan</h2>
        <p className="mt-1 text-sm text-neutral-600">Laporan sudah {statusCode === "SELESAI" ? "selesai" : "ditolak"}. Tidak ada tindakan lanjutan.</p>
        <div className="mt-3"><Feedback state={state} /></div>
      </div>
    );
  }

  async function addProof(list: FileList | null) {
    if (!list?.length) return;
    setBusy(true);
    const next: { file: File; url: string }[] = [];
    for (const f of Array.from(list).slice(0, 3 - proofs.length)) {
      try {
        const file = await compressImage(f);
        next.push({ file, url: URL.createObjectURL(file) });
      } catch {
        /* abaikan file yang tidak bisa dibaca */
      }
    }
    setProofs((p) => [...p, ...next]);
    setBusy(false);
    if (fileInput.current) fileInput.current.value = "";
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!to) return;
    const fd = new FormData();
    fd.set("reportId", String(reportId));
    fd.set("to", to);
    fd.set("note", note);
    proofs.forEach((p) => fd.append("proof", p.file));
    startTransition(() => action(fd));
  }

  const needNote = to !== null && NOTE_REQUIRED.includes(to);
  const needProof = to !== null && PROOF_REQUIRED.includes(to);

  return (
    <form onSubmit={submit} className={`${box} space-y-4`}>
      <div>
        <h2 className="font-semibold text-neutral-900">Tindak lanjut</h2>
        <p className="mt-0.5 text-sm text-neutral-600">Pilih langkah berikutnya untuk laporan ini.</p>
      </div>

      <div className="grid gap-2">
        {options.map((o) => {
          const active = to === o;
          const danger = o === "DITOLAK";
          return (
            <button
              type="button"
              key={o}
              onClick={() => setTo(o)}
              aria-pressed={active}
              className={`rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition ${
                active
                  ? danger
                    ? "border-red-400 bg-red-50 text-red-700 ring-2 ring-red-100"
                    : "border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-100"
                  : "border-neutral-200 text-neutral-800 hover:bg-neutral-50"
              }`}
            >
              {STATUS_ACTION[o]}
            </button>
          );
        })}
      </div>

      {to && (
        <>
          <div>
            <label htmlFor="note" className="mb-1.5 block text-sm font-medium text-neutral-800">
              {to === "DITOLAK" ? "Alasan penolakan" : "Catatan untuk pelapor"} {needNote ? <span className="text-red-600">*</span> : <span className="font-normal text-neutral-500">(opsional)</span>}
            </label>
            <textarea
              id="note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1000}
              placeholder={to === "DITOLAK" ? "Contoh: duplikat dengan LW-2026-00012" : to === "SELESAI" ? "Contoh: lubang sudah ditambal pada 25 Nov" : "Contoh: sudah diteruskan ke Dinas PU"}
              className={inputCls}
            />
            {state?.errors?.note && <p className="mt-1 text-sm text-red-600">{state.errors.note}</p>}
          </div>

          {needProof && (
            <div>
              <p className="mb-1.5 text-sm font-medium text-neutral-800">Foto bukti selesai <span className="text-red-600">*</span></p>
              <div className="grid grid-cols-3 gap-2">
                {proofs.map((p, i) => (
                  <div key={p.url} className="relative aspect-square overflow-hidden rounded-lg bg-neutral-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={`Bukti ${i + 1}`} className="size-full object-cover" />
                    <button type="button" aria-label={`Hapus bukti ${i + 1}`} onClick={() => setProofs((ps) => ps.filter((_, j) => j !== i))} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/60 text-xs text-white">×</button>
                  </div>
                ))}
                {proofs.length < 3 && (
                  <button type="button" disabled={busy} onClick={() => fileInput.current?.click()} className="aspect-square rounded-lg border-2 border-dashed border-neutral-300 text-xs font-medium text-neutral-500 hover:border-brand-500 hover:text-brand-700">
                    {busy ? "…" : "+ Foto"}
                  </button>
                )}
              </div>
              <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" multiple capture="environment" className="hidden" onChange={(e) => addProof(e.target.files)} />
              {state?.errors?.proof && <p className="mt-1 text-sm text-red-600">{state.errors.proof}</p>}
            </div>
          )}

          <button
            disabled={pending || busy}
            className={`w-full rounded-xl px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60 ${to === "DITOLAK" ? "bg-red-600 hover:bg-red-700" : "bg-brand-600 hover:bg-brand-700"}`}
          >
            {pending ? "Menyimpan…" : `Simpan: ${STATUS_ACTION[to]}`}
          </button>
        </>
      )}
      <Feedback state={state} />
    </form>
  );
}

function AssignForm({
  reportId,
  assignee,
  viewer,
  officers,
}: {
  reportId: number;
  assignee: Officer | null;
  viewer: { id: number; role: string };
  officers: Officer[];
}) {
  const [state, action, pending] = useActionState(assignReport, undefined);

  return (
    <div className={`${box} space-y-3`}>
      <h2 className="font-semibold text-neutral-900">Penugasan</h2>
      <p className="text-sm text-neutral-600">
        Ditangani: <span className="font-medium text-neutral-900">{assignee?.name ?? "belum ada"}</span>
      </p>
      {viewer.role === "admin" ? (
        <form action={action} className="flex gap-2">
          <input type="hidden" name="reportId" value={reportId} />
          <select name="assigneeId" defaultValue={assignee?.id ?? ""} aria-label="Pilih petugas" className={inputCls}>
            <option value="">Belum ditugaskan</option>
            {officers.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
          <button disabled={pending} className="shrink-0 rounded-xl bg-neutral-900 px-3 py-2 text-sm font-semibold text-white hover:bg-neutral-700 disabled:opacity-60">
            Simpan
          </button>
        </form>
      ) : assignee?.id !== viewer.id ? (
        <form action={action}>
          <input type="hidden" name="reportId" value={reportId} />
          <input type="hidden" name="assigneeId" value={viewer.id} />
          <button disabled={pending} className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-60">
            {assignee ? "Ambil alih laporan ini" : "Ambil laporan ini"}
          </button>
        </form>
      ) : null}
      <Feedback state={state} />
    </div>
  );
}

function VisibilityForm({ reportId, isPublic }: { reportId: number; isPublic: boolean }) {
  const [state, action, pending] = useActionState(setReportVisibility, undefined);
  return (
    <form action={action} className={`${box} space-y-3`}>
      <h2 className="font-semibold text-neutral-900">Moderasi</h2>
      <p className="text-sm text-neutral-600">
        Saat ini laporan <span className="font-medium text-neutral-900">{isPublic ? "tampil di publik" : "disembunyikan dari publik"}</span>.
      </p>
      <input type="hidden" name="reportId" value={reportId} />
      <input type="hidden" name="isPublic" value={String(!isPublic)} />
      <button disabled={pending} className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-60">
        {isPublic ? "Sembunyikan dari publik" : "Tampilkan ke publik"}
      </button>
      <Feedback state={state} />
    </form>
  );
}

export function StaffPanel(props: {
  reportId: number;
  statusCode: StatusCode;
  assignee: Officer | null;
  isPublic: boolean;
  viewer: { id: number; role: string };
  officers: Officer[];
}) {
  return (
    <div className="space-y-4">
      <StatusForm reportId={props.reportId} statusCode={props.statusCode} />
      <AssignForm reportId={props.reportId} assignee={props.assignee} viewer={props.viewer} officers={props.officers} />
      {props.viewer.role === "admin" && <VisibilityForm reportId={props.reportId} isPublic={props.isPublic} />}
    </div>
  );
}
