"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, signup, type FormState } from "@/app/actions/auth";

function Field({
  label,
  name,
  type = "text",
  placeholder,
  autoComplete,
  defaultValue,
  errors,
  hint,
}: {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  defaultValue?: string;
  errors?: string[];
  hint?: string;
}) {
  const id = `f-${name}`;
  const hasError = !!errors?.length;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-neutral-800">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        placeholder={placeholder}
        autoComplete={autoComplete}
        defaultValue={defaultValue}
        aria-invalid={hasError}
        aria-describedby={hasError ? `${id}-err` : undefined}
        className={`block w-full rounded-xl border bg-white px-3.5 py-2.5 text-[15px] outline-none transition placeholder:text-neutral-400 focus:ring-4 ${
          hasError
            ? "border-red-400 focus:border-red-500 focus:ring-red-100"
            : "border-neutral-300 focus:border-brand-500 focus:ring-brand-100"
        }`}
      />
      {hasError ? (
        <p id={`${id}-err`} className="text-sm text-red-600">
          {errors![0]}
        </p>
      ) : hint ? (
        <p className="text-xs text-neutral-500">{hint}</p>
      ) : null}
    </div>
  );
}

function SubmitButton({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button
      disabled={pending}
      className="w-full rounded-xl bg-brand-600 px-4 py-3 font-semibold text-white transition hover:bg-brand-700 disabled:cursor-wait disabled:opacity-70"
    >
      {pending ? "Memproses…" : children}
    </button>
  );
}

function FormMessage({ state }: { state: FormState }) {
  if (!state?.message) return null;
  return (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
      {state.message}
    </p>
  );
}

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field label="Email" name="email" type="email" autoComplete="email" placeholder="nama@email.com" defaultValue={state?.values?.email} errors={state?.errors?.email} />
      <Field label="Password" name="password" type="password" autoComplete="current-password" errors={state?.errors?.password} />
      <SubmitButton pending={pending}>Masuk</SubmitButton>
      <p className="text-center text-sm text-neutral-600">
        Belum punya akun?{" "}
        <Link href="/daftar" className="font-semibold text-brand-700 hover:underline">
          Daftar sekarang
        </Link>
      </p>
    </form>
  );
}

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, undefined);
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field label="Nama lengkap" name="name" autoComplete="name" defaultValue={state?.values?.name} errors={state?.errors?.name} />
      <Field label="Email" name="email" type="email" autoComplete="email" placeholder="nama@email.com" defaultValue={state?.values?.email} errors={state?.errors?.email} />
      <Field
        label="Nomor HP (opsional)"
        name="phone"
        type="tel"
        autoComplete="tel"
        placeholder="081234567890"
        defaultValue={state?.values?.phone}
        errors={state?.errors?.phone}
        hint="Tidak ditampilkan ke publik."
      />
      <Field label="Password" name="password" type="password" autoComplete="new-password" errors={state?.errors?.password} hint="Minimal 8 karakter, berisi huruf dan angka." />
      <Field label="Ulangi password" name="confirm" type="password" autoComplete="new-password" errors={state?.errors?.confirm} />
      <SubmitButton pending={pending}>Buat akun</SubmitButton>
      <p className="text-center text-sm text-neutral-600">
        Sudah punya akun?{" "}
        <Link href="/masuk" className="font-semibold text-brand-700 hover:underline">
          Masuk
        </Link>
      </p>
    </form>
  );
}
