import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import {
  workflowsExecutionHistory,
  workflowsExecutionStatus,
  workflowsPrSummary,
} from "@/api/generated/sdk.gen";
import type {
  ExecutionEvent,
  ExecutionStatusResponse,
  WorkflowsPrSummaryResponses,
} from "@/api/generated/types.gen";
import { unwrap } from "@/api/unwrap";

type PrSummaryResult = WorkflowsPrSummaryResponses[200];

type ToastKind = "info" | "success" | "error";

type Toast = {
  id: number;
  kind: ToastKind;
  text: string;
  href?: string;
  linkLabel?: string;
};

const TERMINAL_STATUSES = new Set([
  "COMPLETED",
  "FAILED",
  "CANCELED",
  "TERMINATED",
  "TIMED_OUT",
  "CONTINUED_AS_NEW",
]);

const STATUS_LABELS: Record<string, string> = {
  RUNNING: "en cours",
  RETRYING_AFTER_ERROR: "nouvelle tentative après une erreur",
  COMPLETED: "terminé ✅",
  FAILED: "échoué ❌",
  CANCELED: "annulé",
  TERMINATED: "terminé (interrompu)",
  TIMED_OUT: "délai dépassé ⏱",
  CONTINUED_AS_NEW: "relancé",
};

let toastSeq = 0;

const WorkflowsPage = () => {
  const [repo, setRepo] = useState("lucasvv117/my-app");
  const [recipient, setRecipient] = useState(() => localStorage.getItem("gmail-recipient") ?? "");
  const [state, setState] = useState("open");
  const [maxPrs, setMaxPrs] = useState(10);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [executionId, setExecutionId] = useState<string | null>(null);
  const [status, setStatus] = useState<ExecutionStatusResponse | null>(null);
  const [events, setEvents] = useState<ExecutionEvent[]>([]);
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const seenFailures = useRef<Set<string>>(new Set());

  const pushToast = useCallback((kind: ToastKind, text: string, href?: string, linkLabel?: string) => {
    const id = ++toastSeq;
    setToasts((prev) => [...prev.slice(-3), { id, kind, text, href, linkLabel }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 10000);
  }, []);

  const pollStatus = useCallback(
    async (id: string) => {
      try {
        const [s, h] = await Promise.all([
          unwrap(workflowsExecutionStatus({ path: { execution_id: id }, throwOnError: true })),
          unwrap(workflowsExecutionHistory({ path: { execution_id: id }, throwOnError: true })),
        ]);
        setStatus(s);
        setEvents(h.events ?? []);

        // Toast on new activity failures so the cause is visible immediately.
        for (const e of h.events ?? []) {
          if (e.event_type.includes("FAILED") && e.detail) {
            const key = e.event_id + e.detail;
            if (!seenFailures.current.has(key)) {
              seenFailures.current.add(key);
              pushToast("error", `${e.event_type.replace("EVENT_TYPE_", "")} : ${e.detail.slice(0, 300)}`);
            }
          }
          if (e.auth_url) {
            const key = "auth" + e.auth_url;
            if (!seenFailures.current.has(key)) {
              seenFailures.current.add(key);
              pushToast("info", "Autorisation requise pour un connecteur (Gmail/GitHub)", e.auth_url, "Autoriser");
            }
          }
        }

        if (TERMINAL_STATUSES.has(s.status)) {
          if (pollTimer.current) clearInterval(pollTimer.current);
          pollTimer.current = null;
          if (s.status === "COMPLETED") {
            pushToast("success", `Workflow terminé avec succès (${s.workflow})`);
          } else {
            pushToast(
              "error",
              `Workflow ${STATUS_LABELS[s.status] ?? s.status}${s.error ? ` : ${s.error}` : ""}`
            );
          }
        }
      } catch (e) {
        pushToast("error", `Statut illisible : ${e instanceof Error ? e.message : String(e)}`);
      }
    },
    [pushToast]
  );

  useEffect(() => {
    if (executionId) {
      pollStatus(executionId);
      pollTimer.current = setInterval(() => pollStatus(executionId), 2500);
    }
    return () => {
      if (pollTimer.current) clearInterval(pollTimer.current);
    };
  }, [executionId, pollStatus]);

  const mutation = useMutation({
    mutationFn: async () =>
      unwrap(
        workflowsPrSummary({
          body: { repo, state, max_prs: maxPrs, recipient },
          throwOnError: true,
        })
      ),
    onSuccess: (data: PrSummaryResult) => {
      localStorage.setItem("gmail-recipient", recipient);
      setExecutionId(data.execution_id);
      setStatus(null);
      setEvents([]);
      seenFailures.current = new Set();
      pushToast("info", `Workflow ${data.workflow} déclenché — exécution ${data.execution_id.slice(0, 12)}…`);
    },
    onError: (e) => {
      pushToast("error", `Échec du déclenchement : ${e instanceof Error ? e.message : String(e)}`);
    },
  });

  const authUrls = events.filter((e) => e.auth_url).map((e) => e.auth_url as string);
  const failures = events.filter((e) => e.event_type.includes("FAILED") && e.detail);

  return (
    <main className="mx-auto flex min-h-full max-w-2xl flex-col justify-center gap-6 p-8">
      {/* Toasts */}
      <div className="fixed right-4 top-4 z-50 flex w-96 flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={
              "rounded border p-3 text-sm shadow " +
              (t.kind === "success"
                ? "border-green-300 bg-green-50 text-green-800"
                : t.kind === "error"
                  ? "border-red-300 bg-red-50 text-red-700"
                  : "border-blue-300 bg-blue-50 text-blue-800")
            }
          >
            <p className="break-words">{t.text}</p>
            {t.href && (
              <a className="mt-1 inline-block font-medium underline" href={t.href} target="_blank" rel="noreferrer">
                {t.linkLabel ?? t.href}
              </a>
            )}
          </div>
        ))}
      </div>

      <div>
        <h1 className="text-3xl font-semibold">Workflows</h1>
        <p className="text-sm text-neutral-500">
          Déclenche le workflow <code>pr-summary-gmail-draft</code> : liste les PR GitHub et prépare un
          brouillon Gmail.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Repo GitHub (owner/repo)
          <input
            className="rounded border border-neutral-300 px-3 py-2"
            value={repo}
            onChange={(e) => setRepo(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          État des PR
          <select
            className="rounded border border-neutral-300 px-3 py-2"
            value={state}
            onChange={(e) => setState(e.target.value)}
          >
            <option value="open">open</option>
            <option value="closed">closed</option>
            <option value="all">all</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Destinataire du brouillon Gmail (ton adresse)
          <input
            type="email"
            placeholder="toi@gmail.com"
            className="rounded border border-neutral-300 px-3 py-2"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Nombre max de PR
          <input
            type="number"
            min={1}
            max={50}
            className="rounded border border-neutral-300 px-3 py-2"
            value={maxPrs}
            onChange={(e) => setMaxPrs(Number(e.target.value))}
          />
        </label>
        <button
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending || recipient.trim() === ""}
          className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
        >
          {mutation.isPending ? "Déclenchement…" : "Générer le récap PR → brouillon Gmail"}
        </button>
      </div>

      {executionId && (
        <div className="flex flex-col gap-3 rounded border border-neutral-200 p-4 text-sm">
          <p className="font-medium">Exécution suivie</p>
          <p className="break-all text-neutral-600">id : {executionId}</p>
          {status && (
            <p>
              Statut :{" "}
              <span
                className={
                  status.status === "COMPLETED"
                    ? "font-medium text-green-700"
                    : TERMINAL_STATUSES.has(status.status)
                      ? "font-medium text-red-700"
                      : "font-medium text-blue-700"
                }
              >
                {STATUS_LABELS[status.status] ?? status.status}
              </span>
            </p>
          )}
          {status?.error && <p className="text-red-700">Erreur : {status.error}</p>}
          {status?.result != null && (
            <pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded bg-neutral-50 p-2 text-xs">
              {typeof status.result === "string" ? status.result : JSON.stringify(status.result, null, 2)}
            </pre>
          )}
          {authUrls.length > 0 && (
            <div className="rounded border border-amber-300 bg-amber-50 p-3">
              <p className="font-medium text-amber-800">Autorisation requise</p>
              {authUrls.map((u) => (
                <a key={u} href={u} target="_blank" rel="noreferrer" className="block break-all text-blue-700 underline">
                  {u}
                </a>
              ))}
            </div>
          )}
          {failures.length > 0 && (
            <div className="flex flex-col gap-1">
              <p className="font-medium text-red-700">Échecs récents</p>
              {failures.slice(-5).map((f) => (
                <p key={f.event_id} className="break-words text-xs text-red-600">
                  [{f.event_type.replace("EVENT_TYPE_", "")}] {f.detail}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {mutation.isError && (
        <div className="rounded border border-red-300 bg-red-50 p-4 text-sm text-red-700">
          {mutation.error instanceof Error ? mutation.error.message : String(mutation.error)}
        </div>
      )}
    </main>
  );
};

export const Route = createFileRoute("/workflows")({
  component: WorkflowsPage,
});
