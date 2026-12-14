"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Modal } from "./Modal";
import { CodeBoxes } from "./CodeBoxes";
import { editProject, lockPrivate, removeProject, removeVersion, requestUpload, unlockPrivate, uploadFinished } from "@/app/actions";
import { fmt, type Dictionary } from "@/i18n/dictionaries";
import { href, type Locale } from "@/i18n/config";
import { STATUSES, formatFromFilename, type Status, type Visibility } from "@/lib/projects-core";

const FILE_ACCEPT = ".pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation";

export type Card = {
  id: string;
  title: { en: string; id: string };
  date: string;
  status: Status;
  visibility: Visibility;
  /** Newest first. Display fields only. */
  versions: { rev: number; format: string; createdAt: string }[];
};

type T = Dictionary["proj"];
type CodeError = { ok: false; error: string; retryAfter?: number };

const MB = 10;
const MAX_BYTES = MB * 1024 * 1024;

const STATUS_STYLE: Record<Status, string> = {
  not_started: "border-line text-muted",
  in_progress: "border-sky-400/40 text-sky-300",
  on_hold: "border-amber-400/40 text-amber-300",
  completed: "border-emerald-400/40 text-emerald-300",
  cancelled: "border-red-400/40 text-red-300",
};

function monthLabel(ym: string, locale: Locale) {
  const [y, m] = ym.split("-").map(Number);
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "id-ID", { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
}

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function codeErrorText(res: CodeError, t: T) {
  if (res.error === "tooMany") return fmt(t.tooMany, { s: res.retryAfter ?? 60 });
  if (res.error === "invalid") return t.invalid;
  if (res.error === "meta") return t.metaInvalid;
  if (res.error === "format") return t.notSupported;
  if (res.error === "last") return t.lastVersion;
  return t.serverError;
}

export function ProjectGrid({ cards, locale, unlocked, t }: { cards: Card[]; locale: Locale; unlocked: boolean; t: T }) {
  const router = useRouter();
  const [unlocking, setUnlocking] = useState<Card | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [managing, setManaging] = useState<Card | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const groups: { key: Visibility; label: string }[] = [
    { key: "public", label: t.public },
    { key: "private", label: t.private },
  ];

  const open = (c: Card) => {
    if (c.visibility === "private" && !unlocked) setUnlocking(c);
    else router.push(href(locale, `/projects/${c.id}`));
  };

  return (
    <>
      <div className="mb-10 mt-8 flex flex-wrap items-center justify-between gap-3">
        <p role="status" aria-live="polite" className="text-sm text-accent">
          {notice ?? (unlocked ? t.unlockedNote : "")}
        </p>
        <div className="flex gap-2">
          {unlocked && (
            <button
              type="button"
              className="btn"
              onClick={async () => {
                await lockPrivate();
                setNotice(null);
                router.refresh();
              }}
            >
              {t.lock}
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={() => setUploadOpen(true)}>
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <path d="M10 14V4m0 0L6 8m4-4l4 4M4 16h12" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {t.uploadNew}
          </button>
        </div>
      </div>

      {cards.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-6 py-16 text-center text-muted">{t.empty}</p>
      ) : (
        groups.map((g) => {
          const items = cards.filter((c) => c.visibility === g.key);
          return (
            <section key={g.key} aria-labelledby={`group-${g.key}`} className="mb-12">
              <h2 id={`group-${g.key}`} className="mb-4 flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-muted">
                {g.label}
                <span className="tabular rounded-full bg-surface-2 px-2 py-0.5 text-[11px] tracking-normal">{items.length}</span>
              </h2>
              {items.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line px-6 py-8 text-center text-sm text-muted">{t.emptyGroup}</p>
              ) : (
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((c) => (
                    <li key={c.id} className="group relative flex min-h-40 flex-col rounded-xl border border-line bg-surface transition-colors hover:border-muted/60">
                      <button
                        type="button"
                        onClick={() => open(c)}
                        aria-label={`${c.title[locale]} · ${t.status[c.status]} · ${monthLabel(c.date, locale)}${
                          c.visibility === "private" ? ` · ${unlocked ? t.unlocked : t.locked}` : ""
                        }`}
                        className="flex flex-1 flex-col gap-5 p-5 text-left after:absolute after:inset-0 after:rounded-xl"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span className={`rounded-full border px-2.5 py-0.5 text-xs ${STATUS_STYLE[c.status]}`}>
                            {t.status[c.status]}
                          </span>
                          {c.visibility === "private" && (
                            <span className="text-muted" title={unlocked ? t.unlocked : t.locked}>
                              <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                                <rect x="4" y="9" width="12" height="8" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                                <path
                                  d={unlocked ? "M7 9V6.5a3 3 0 0 1 5.8-1" : "M7 9V6.5a3 3 0 0 1 6 0V9"}
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1.6"
                                  strokeLinecap="round"
                                />
                              </svg>
                              <span className="sr-only">{unlocked ? t.unlocked : t.locked}</span>
                            </span>
                          )}
                        </div>
                        <h3 className="flex-1 font-medium leading-snug text-pretty">{c.title[locale]}</h3>
                        <p className="tabular font-mono text-xs text-muted">{monthLabel(c.date, locale)}</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setManaging(c)}
                        aria-label={`${t.manage}: ${c.title[locale]}`}
                        className="absolute bottom-4 right-4 z-10 rounded-md px-2 py-1 text-xs text-muted opacity-70 transition hover:bg-surface-2 hover:text-fg hover:opacity-100 focus-visible:opacity-100"
                      >
                        {t.manage}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })
      )}

      <Modal open={!!unlocking} onClose={() => setUnlocking(null)} title={t.privateTitle} closeLabel={t.close}>
        {unlocking && (
          <UnlockForm
            card={unlocking}
            locale={locale}
            t={t}
            onDone={() => {
              const id = unlocking.id;
              setUnlocking(null);
              router.push(href(locale, `/projects/${id}`));
            }}
          />
        )}
      </Modal>

      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title={t.uploadTitle} closeLabel={t.close}>
        {uploadOpen && (
          <UploadForm
            t={t}
            onDone={() => {
              setUploadOpen(false);
              setNotice(t.uploadDone);
              router.refresh();
            }}
          />
        )}
      </Modal>

      <Modal open={!!managing} onClose={() => setManaging(null)} title={t.editTitle} closeLabel={t.close}>
        {managing && (
          <ManageForm
            card={managing}
            locale={locale}
            t={t}
            onDone={() => {
              setManaging(null);
              router.refresh();
            }}
          />
        )}
      </Modal>
    </>
  );
}

function UnlockForm({ card, locale, t, onDone }: { card: Card; locale: Locale; t: T; onDone: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <div>
      <p className="mb-6 text-sm text-muted">{fmt(t.privateLead, { title: card.title[locale] })}</p>
      <CodeBoxes
        t={t}
        disabled={pending}
        invalid={!!error}
        describedBy={error ? "unlock-error" : undefined}
        onComplete={async (code, reset) => {
          setPending(true);
          setError(null);
          const res = await unlockPrivate(code);
          setPending(false);
          if (res.ok) return onDone();
          setError(codeErrorText(res, t));
          reset();
        }}
      />
      <p id="unlock-error" role="alert" className="mt-3 min-h-5 text-sm text-danger">
        {pending ? t.submitting : error}
      </p>
    </div>
  );
}

function UploadCodeField({ id = "upload-code" }: { id?: string }) {
  return (
    <input
      id={id}
      name="uploadCode"
      type="password"
      required
      minLength={8}
      maxLength={128}
      autoComplete="off"
      aria-describedby={`${id}-hint`}
      className="field"
    />
  );
}

function MetaFields({ t, defaults }: { t: T; defaults?: Card }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="title-en" className="mb-1.5 block text-sm">
            {t.titleEn}
          </label>
          <input id="title-en" name="titleEn" required maxLength={120} defaultValue={defaults?.title.en} className="field" />
        </div>
        <div>
          <label htmlFor="title-id" className="mb-1.5 block text-sm">
            {t.titleId}
          </label>
          <input
            id="title-id"
            name="titleId"
            maxLength={120}
            defaultValue={defaults && defaults.title.id !== defaults.title.en ? defaults.title.id : ""}
            placeholder={t.titleIdHint}
            className="field placeholder:text-muted/60"
          />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="date" className="mb-1.5 block text-sm">
            {t.date}
          </label>
          <input
            id="date"
            name="date"
            type="month"
            required
            min="2000-01"
            max="2100-12"
            defaultValue={defaults?.date ?? currentMonth()}
            className="field [color-scheme:dark]"
          />
        </div>
        <div>
          <label htmlFor="status" className="mb-1.5 block text-sm">
            {t.statusLabel}
          </label>
          <select id="status" name="status" defaultValue={defaults?.status ?? "not_started"} className="field">
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t.status[s]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm">{t.visibility}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(["public", "private"] as const).map((v) => (
            <label
              key={v}
              className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-bg px-3 py-2.5 has-[:checked]:border-accent"
            >
              <input
                type="radio"
                name="visibility"
                value={v}
                defaultChecked={(defaults?.visibility ?? "private") === v}
                className="mt-1 accent-[var(--color-accent)]"
              />
              <span>
                <span className="block text-sm">{v === "public" ? t.public : t.private}</span>
                <span className="block text-xs text-muted">{v === "public" ? t.publicHint : t.privateHint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

function readMeta(fd: FormData) {
  return {
    titleEn: String(fd.get("titleEn") ?? ""),
    titleId: String(fd.get("titleId") ?? ""),
    date: String(fd.get("date") ?? ""),
    status: String(fd.get("status") ?? ""),
    visibility: String(fd.get("visibility") ?? ""),
  };
}

/** Client-side check; the server checks the extension again when issuing the upload ticket. */
function fileProblem(file: unknown, t: T): string | null {
  if (!(file instanceof File) || file.size === 0 || !formatFromFilename(file.name)) return t.notSupported;
  if (file.size > MAX_BYTES) return fmt(t.tooLarge, { mb: MB });
  return null;
}

/** Gets a ticket, uploads straight to Cloudinary, then refreshes the list. Returns an error message or null. */
async function uploadSource(
  form: HTMLFormElement,
  fd: FormData,
  file: File,
  replaceId: string | undefined,
  setProgress: (p: number | null) => void,
  t: T,
): Promise<string | null> {
  setProgress(0);
  const res = await requestUpload(String(fd.get("uploadCode") ?? ""), readMeta(fd), file.name, replaceId);
  if (!res.ok) {
    setProgress(null);
    if (res.error === "invalid") (form.elements.namedItem("uploadCode") as HTMLInputElement | null)?.select();
    return res.error === "format" ? t.notSupported : codeErrorText(res, t);
  }

  const body = new FormData();
  for (const [k, v] of Object.entries(res.ticket.fields)) body.append(k, v);
  body.append("file", file);

  const uploaded = await new Promise<{ public_id: string; version: number; signature: string } | null>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", res.ticket.url);
    xhr.upload.onprogress = (ev) => ev.lengthComputable && setProgress(Math.round((ev.loaded / ev.total) * 100));
    xhr.onload = () => {
      try {
        resolve(xhr.status >= 200 && xhr.status < 300 ? JSON.parse(xhr.responseText) : null);
      } catch {
        resolve(null);
      }
    };
    xhr.onerror = () => resolve(null);
    xhr.send(body);
  });

  if (!uploaded) {
    setProgress(null);
    return t.serverError;
  }
  await uploadFinished(uploaded.public_id, String(uploaded.version), uploaded.signature);
  setProgress(null);
  return null;
}

function UploadForm({ t, onDone }: { t: T; onDone: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get("file");
    const problem = fileProblem(file, t);
    if (problem || !(file instanceof File)) return setError(problem);
    const err = await uploadSource(form, fd, file, undefined, setProgress, t);
    if (err) return setError(err);
    onDone();
  }

  const busy = progress !== null;
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="file" className="mb-1.5 block text-sm">
          {t.file}
        </label>
        <input
          id="file"
          name="file"
          type="file"
          accept={FILE_ACCEPT}
          required
          aria-describedby="file-hint"
          className="block w-full text-sm text-muted file:mr-3 file:rounded-md file:border-0 file:bg-surface-2 file:px-3 file:py-2 file:text-sm file:text-fg hover:file:bg-line"
        />
        <p id="file-hint" className="mt-1.5 text-xs text-muted">
          {fmt(t.fileHint, { mb: MB })}
        </p>
      </div>
      <MetaFields t={t} />
      <div>
        <label htmlFor="upload-code" className="mb-1.5 block text-sm">
          {t.uploadCodeLabel}
        </label>
        <UploadCodeField />
        <p id="upload-code-hint" className="mt-1.5 text-xs text-muted">
          {t.uploadCodeHint}
        </p>
      </div>
      {busy && (
        <div>
          <div className="h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
            <div className="h-full bg-accent transition-[width]" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}
      <p role="alert" className="min-h-5 text-sm text-danger">
        {error}
      </p>
      <button type="submit" disabled={busy} className="btn btn-primary w-full">
        {busy ? fmt(t.uploading, { p: progress ?? 0 }) : t.upload}
      </button>
    </form>
  );
}

function ManageForm({ card, locale, t, onDone }: { card: Card; locale: Locale; t: T; onDone: () => void }) {
  const [mode, setMode] = useState<"edit" | "versions" | "delete">("edit");
  const [rev, setRev] = useState<number>(card.versions[1]?.rev ?? card.versions[0]?.rev ?? 1);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const title = card.title[locale];
  // With a single version there is nothing to delete here, so no code or button is needed.
  const onlyVersion = mode === "versions" && card.versions.length < 2;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (onlyVersion) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    const code = String(fd.get("uploadCode") ?? "");
    if (mode === "delete" && typed.trim() !== title) return setError(t.deleteMismatch);

    if (mode === "versions") {
      setPending(true);
      const res = await removeVersion(code, card.id, rev);
      setPending(false);
      if (res.ok) return onDone();
      setError(codeErrorText(res, t));
      if (res.error === "invalid") (form.elements.namedItem("uploadCode") as HTMLInputElement | null)?.select();
      return;
    }

    // A chosen file replaces the source. The upload carries the edited metadata and the old file stays in history.
    const file = fd.get("file");
    if (mode === "edit" && file instanceof File && file.size > 0) {
      const problem = fileProblem(file, t);
      if (problem) return setError(problem);
      setPending(true);
      const err = await uploadSource(form, fd, file, card.id, setProgress, t);
      setPending(false);
      if (err) return setError(err);
      return onDone();
    }

    setPending(true);
    const res = mode === "edit" ? await editProject(code, card.id, readMeta(fd)) : await removeProject(code, card.id);
    setPending(false);
    if (res.ok) return onDone();
    setError(codeErrorText(res, t));
    if (res.error === "invalid") (form.elements.namedItem("uploadCode") as HTMLInputElement | null)?.select();
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div role="tablist" className="flex gap-1 rounded-lg bg-bg p-1">
        {(["edit", "versions", "delete"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m);
              setError(null);
            }}
            className={`flex-1 rounded-md px-3 py-1.5 text-sm transition-colors ${mode === m ? "bg-surface-2 text-fg" : "text-muted hover:text-fg"}`}
          >
            {m === "edit" ? t.edit : m === "versions" ? t.versions : t.delete}
          </button>
        ))}
      </div>

      {mode === "edit" ? (
        <>
          <MetaFields t={t} defaults={card} />
          <div>
            <label htmlFor="replace-file" className="mb-1.5 block text-sm">
              {t.replaceFile}
            </label>
            <input
              id="replace-file"
              name="file"
              type="file"
              accept={FILE_ACCEPT}
              aria-describedby="replace-hint"
              className="block w-full text-sm text-muted file:mr-3 file:rounded-md file:border-0 file:bg-surface-2 file:px-3 file:py-2 file:text-sm file:text-fg hover:file:bg-line"
            />
            <p id="replace-hint" className="mt-1.5 text-xs text-muted">
              {fmt(t.replaceHint, { mb: MB })}
            </p>
          </div>
        </>
      ) : mode === "versions" ? (
        card.versions.length < 2 ? (
          <p className="text-sm text-muted">{t.lastVersion}</p>
        ) : (
          <fieldset>
            <legend className="mb-1.5 text-sm">{t.deleteVersionLead}</legend>
            <div className="space-y-2">
              {card.versions.map((v, i) => (
                <label
                  key={v.rev}
                  className="tabular flex cursor-pointer items-center gap-3 rounded-lg border border-line bg-bg px-3 py-2 text-sm has-[:checked]:border-danger"
                >
                  <input
                    type="radio"
                    name="rev"
                    checked={rev === v.rev}
                    onChange={() => setRev(v.rev)}
                    className="accent-[var(--color-danger)]"
                  />
                  v{v.rev} · {v.format.toUpperCase()} · {v.createdAt.slice(0, 10)}
                  {i === 0 ? ` · ${t.current}` : ""}
                </label>
              ))}
            </div>
          </fieldset>
        )
      ) : (
        <>
          <p className="text-sm text-muted">{t.deleteLead}</p>
          <p className="rounded-md bg-bg px-3 py-2 font-mono text-sm">{title}</p>
          <input aria-label={t.deleteTitle} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className="field" />
        </>
      )}

      {!onlyVersion && (
        <div>
          <label htmlFor="manage-code" className="mb-1.5 block text-sm">
            {t.uploadCodeLabel}
          </label>
          <UploadCodeField id="manage-code" />
          <p id="manage-code-hint" className="mt-1.5 text-xs text-muted">
            {t.uploadCodeHint}
          </p>
        </div>
      )}

      <p role="alert" className="min-h-5 text-sm text-danger">
        {error}
      </p>
      {onlyVersion ? null : mode === "edit" ? (
        <button type="submit" disabled={pending} className="btn btn-primary w-full">
          {progress !== null ? fmt(t.uploading, { p: progress }) : pending ? t.saving : t.save}
        </button>
      ) : mode === "versions" ? (
        <button type="submit" disabled={pending || card.versions.length < 2} className="btn btn-danger w-full">
          {pending ? t.deleting : fmt(t.deleteVersion, { rev })}
        </button>
      ) : (
        <button type="submit" disabled={pending || typed.trim() !== title} className="btn btn-danger w-full">
          {pending ? t.deleting : t.delete}
        </button>
      )}
    </form>
  );
}
