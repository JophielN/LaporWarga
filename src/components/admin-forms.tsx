"use client";

import { startTransition, useActionState, useState } from "react";
import { btn, field } from "@/components/ui";
import { Select } from "@/components/affectui/select";
import { createArea, createStaffUser, saveCategory, updateUser, type AdminFormState } from "@/app/actions/admin";
import { MAX_SLA_HOURS } from "@/lib/status";

const inputCls = field({ size: "sm" });
const btnCls = btn({ size: "sm" });

function Msg({ state }: { state: AdminFormState }) {
  if (state?.ok) return <p role="status" className="text-sm font-medium text-brand-700">{state.ok}</p>;
  if (state?.error) return <p role="alert" className="text-sm font-medium text-red-600">{state.error}</p>;
  return null;
}

function Err({ state, name }: { state: AdminFormState; name: string }) {
  const e = state?.errors?.[name]?.[0];
  return e ? <p className="mt-1 text-xs text-red-600">{e}</p> : null;
}

// ---------- Kategori ----------

type Agency = { id: number; name: string };
export type CategoryRowData = {
  id: number;
  name: string;
  icon: string | null;
  description: string | null;
  agencyId: number | null;
  slaHours: number;
  isSensitive: boolean;
  isActive: boolean;
  reportCount: number;
};

export function CategoryForm({ category, agencies }: { category?: CategoryRowData; agencies: Agency[] }) {
  const [state, action, pending] = useActionState(saveCategory, undefined);
  const isNew = !category;
  const v = state?.values;

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-12 sm:items-start">
      {category && <input type="hidden" name="id" value={category.id} />}
      <div className="sm:col-span-1">
        <label className="mb-1 block text-xs font-medium text-neutral-500">Ikon</label>
        <input name="icon" defaultValue={v?.icon ?? category?.icon ?? ""} maxLength={8} className={`${inputCls} text-center`} />
      </div>
      <div className="sm:col-span-3">
        <label className="mb-1 block text-xs font-medium text-neutral-500">Nama</label>
        <input name="name" defaultValue={v?.name ?? category?.name} required className={inputCls} />
        <Err state={state} name="name" />
      </div>
      <div className="sm:col-span-4">
        <label className="mb-1 block text-xs font-medium text-neutral-500">Deskripsi</label>
        <input name="description" defaultValue={v?.description ?? category?.description ?? ""} maxLength={200} className={inputCls} />
      </div>
      <div className="sm:col-span-2">
        <label className="mb-1 block text-xs font-medium text-neutral-500">Dinas</label>
        <Select
          name="agencyId"
          aria-label="Dinas"
          size="sm"
          defaultValue={String(v?.agencyId ?? category?.agencyId ?? "")}
          options={[{ value: "", label: "Belum ada dinas" }, ...agencies.map((a) => ({ value: String(a.id), label: a.name }))]}
        />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`sla-${category?.id ?? "baru"}`} className="mb-1 block text-xs font-medium text-neutral-500">
          Target respons (jam, maksimal {MAX_SLA_HOURS} jam = 2 minggu)
        </label>
        <input id={`sla-${category?.id ?? "baru"}`} name="slaHours" type="number" min={1} max={MAX_SLA_HOURS} defaultValue={v?.slaHours ?? category?.slaHours ?? 48} className={inputCls} />
        <Err state={state} name="slaHours" />
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 sm:col-span-12">
        <label className="flex items-center gap-2 text-sm text-neutral-700">
          <input type="checkbox" name="isActive" defaultChecked={category?.isActive ?? true} className="size-4 accent-brand-600" />
          Aktif (bisa dipilih warga)
        </label>
        <label className="flex items-center gap-2 text-sm text-neutral-700">
          <input type="checkbox" name="isSensitive" defaultChecked={category?.isSensitive ?? false} className="size-4 accent-brand-600" />
          Sensitif (tidak tampil di publik)
        </label>
        {category && <span className="text-xs text-neutral-500">{category.reportCount} laporan</span>}
        <div className="ml-auto flex items-center gap-3">
          <Msg state={state} />
          <button disabled={pending} className={btnCls}>{pending ? "Menyimpan…" : isNew ? "Tambah kategori" : "Simpan"}</button>
        </div>
      </div>
    </form>
  );
}

// ---------- Pengguna ----------

type AreaOption = { id: number; name: string };

export function CreateStaffForm({ areas }: { areas: AreaOption[] }) {
  const [state, action, pending] = useActionState(createStaffUser, undefined);
  const v = state?.values;
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 lg:items-start">
      <div className="lg:col-span-1">
        <label className="mb-1 block text-xs font-medium text-neutral-500">Nama</label>
        <input name="name" defaultValue={v?.name ?? ""} className={inputCls} />
        <Err state={state} name="name" />
      </div>
      <div className="lg:col-span-1">
        <label className="mb-1 block text-xs font-medium text-neutral-500">Email</label>
        <input name="email" type="email" defaultValue={v?.email ?? ""} className={inputCls} />
        <Err state={state} name="email" />
      </div>
      <div className="lg:col-span-1">
        <label className="mb-1 block text-xs font-medium text-neutral-500">Password awal</label>
        <input name="password" type="password" autoComplete="new-password" className={inputCls} />
        <Err state={state} name="password" />
      </div>
      <div className="lg:col-span-1">
        <label className="mb-1 block text-xs font-medium text-neutral-500">Peran</label>
        <Select
          name="role"
          aria-label="Peran"
          size="sm"
          defaultValue={String(v?.role ?? "petugas")}
          options={[
            { value: "petugas", label: "Petugas" },
            { value: "admin", label: "Admin" },
          ]}
        />
      </div>
      <div className="lg:col-span-1">
        <label className="mb-1 block text-xs font-medium text-neutral-500">Wilayah tugas</label>
        <Select
          name="areaId"
          aria-label="Wilayah tugas"
          size="sm"
          defaultValue={String(v?.areaId ?? "")}
          options={[{ value: "", label: "Tidak ada" }, ...areas.map((a) => ({ value: String(a.id), label: a.name }))]}
        />
      </div>
      <div className="flex items-end lg:col-span-1 lg:pt-5">
        <button disabled={pending} className={`${btnCls} w-full`}>{pending ? "Membuat…" : "Buat akun"}</button>
      </div>
      <div className="sm:col-span-2 lg:col-span-6"><Msg state={state} /></div>
    </form>
  );
}

export function UserRowForm({ user, isSelf }: { user: { id: number; role: string; isActive: boolean }; isSelf: boolean }) {
  const [state, action, pending] = useActionState(updateUser, undefined);
  const [dirty, setDirty] = useState(false);
  if (isSelf) return <span className="text-xs text-neutral-500">Akun kamu</span>;
  return (
    <form action={action} onChange={() => setDirty(true)} className="flex flex-wrap items-center justify-end gap-2">
      <input type="hidden" name="userId" value={user.id} />
      {/* Pilihan dropdown tidak memicu onChange form, jadi tandai berubah dari sini. */}
      <Select
        name="role"
        aria-label="Peran"
        size="sm"
        className="w-32"
        defaultValue={user.role}
        onChange={() => setDirty(true)}
        options={[
          { value: "warga", label: "Warga" },
          { value: "petugas", label: "Petugas" },
          { value: "admin", label: "Admin" },
        ]}
      />
      <label className="flex items-center gap-1.5 text-sm text-neutral-700">
        <input type="checkbox" name="isActive" defaultChecked={user.isActive} className="size-4 accent-brand-600" />
        Aktif
      </label>
      <button disabled={pending || !dirty} className="rounded-lg border border-neutral-300 px-2.5 py-1.5 text-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-40">
        Simpan
      </button>
      {state && <div className="w-full text-right"><Msg state={state} /></div>}
    </form>
  );
}

// ---------- Wilayah ----------

export function CreateAreaForm({ parents }: { parents: { id: number; name: string; type: string }[] }) {
  const [state, action, pending] = useActionState(createArea, undefined);
  const [type, setType] = useState("KELURAHAN");
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [handled, setHandled] = useState(state);
  // Setelah berhasil, kosongkan nama saja: jenis & induk tetap untuk input berikutnya.
  if (state !== handled) {
    setHandled(state);
    if (state?.ok) setName("");
  }
  const parentType = type === "RW" ? "KELURAHAN" : type === "KELURAHAN" ? "KECAMATAN" : null;
  const options = parents.filter((p) => p.type === parentType);

  // Kirim lewat onSubmit (bukan prop action) supaya React tidak mereset isian form.
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-4 sm:items-start">
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-500">Jenis</label>
        <Select
          name="type"
          aria-label="Jenis"
          size="sm"
          value={type}
          onChange={(next) => {
            setType(next as typeof type);
            setParentId("");
          }}
          options={[
            { value: "KECAMATAN", label: "Kecamatan" },
            { value: "KELURAHAN", label: "Kelurahan" },
            { value: "RW", label: "RW" },
          ]}
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-500">Nama</label>
        <input
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={type === "RW" ? "RW 04" : type === "KELURAHAN" ? "Kelurahan Melati" : "Kecamatan Baru"}
          className={inputCls}
        />
        <Err state={state} name="name" />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-500">Induk</label>
        <Select
          name="parentId"
          aria-label="Induk"
          size="sm"
          disabled={!parentType}
          value={parentId || null}
          onChange={setParentId}
          placeholder={parentType ? `Pilih ${parentType.toLowerCase()}…` : "Tidak ada"}
          options={options.map((p) => ({ value: String(p.id), label: p.name }))}
        />
        <Err state={state} name="parentId" />
      </div>
      <div className="sm:pt-5">
        <button disabled={pending} className={`${btnCls} w-full`}>{pending ? "Menambah…" : "Tambah wilayah"}</button>
      </div>
      <div className="sm:col-span-4"><Msg state={state} /></div>
    </form>
  );
}
