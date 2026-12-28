import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { workflowsExecutionStatus, workflowsPrSummary } from "@/api/generated/sdk.gen";
import type {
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
  COMPLETED: "terminé",
  FAILED: "échoué",
  CANCELED: "annulé",
  TERMINATED: "terminé (interrompu)",
  TIMED_OUT: "délai dépassé",
  CONTINUED_AS_NEW: "relancé",
};

let toastSeq = 0;

const WorkflowsPage = () => {
  const [repo, setRepo] = useState("lucasvanviet/my-app");
  const [state, setState] = useState("open");
  const [maxPrs, setMaxPrs] = useState(10);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [executionId, setExecutionId] = useState<string | null>(null);
  const [status, setStatus] = useState<ExecutionStatusResponse | null>(null);
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const pushToast = useCallback((kind: ToastKind, text: string) => {
    const id = ++toastSeq;
    setToasts((prev) => [...prev, { id, kind, text }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 8000);
  }, []);

  const pollStatus = useCallback(
    async (id: string) => {
      try {
        const s = await unwrap(
          workflowsExecutionStatus({ path: { execution_id: id }, throwOnError: true })
        );
        setStatus(s);
        if (TERMINAL_STATUSES.has(s.status)) {
          if (pollTimer.current) clearInterval(pollTimer.current);
          pollTimer.current = null;
          if (s.status === "COMPLETED") {
            pushToast("success", `Workflow terminé avec succès (${s.workflow})`);
          } else {
            pushToast("error", `Workflow ${STATUS_LABELS[s.status] ?? s.status}${s.error ? ` : ${s.error}` : ""}`);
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
          body: { repo, state, max_prs: maxPrs },
          throwOnError: true,
        })
      ),
    onSuccess: (data: PrSummaryResult) => {
      setExecutionId(data.execution_id);
      setStatus(null);
      pushToast("info", `Workflow ${data.workflow} déclenché — exécution ${data.execution_id.slice(0, 12)}…`);
    },
    onError: (e) => {
      pushToast("error", `Échec du déclenchement : ${e instanceof Error ? e.message : String(e)}`);
    },
  });

  const result = status;

  return (
    <main className="mx-auto flex min-h-full max-w-2xl flex-col justify-center gap-6 p-8">
      {/* Toasts */}
      <div className="fixed right-4 top-4 z-50 flex w-80 flex-col gap-2">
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
            {t.text}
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
          disabled={mutation.isPending}
          className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
        >
          {mutation.isPending ? "Déclenchement…" : "Générer le récap PR → brouillon Gmail"}
        </button>
      </div>

      {executionId && (
        <div className="rounded border border-neutral-200 p-4 text-sm">
          <p className="font-medium">Exécution en suivi</p>
          <p className="break-all text-neutral-600">id : {executionId}</p>
          {result && (
            <div className="mt-2 flex flex-col gap-1">
              <p>
                Statut :{" "}
                <span
                  className={
                    result.status === "COMPLETED"
                      ? "font-medium text-green-700"
                      : TERMINAL_STATUSES.has(result.status)
                        ? "font-medium text-red-700"
                        : "font-medium text-blue-700"
                  }
                >
                  {STATUS_LABELS[result.status] ?? result.status}
                </span>
              </p>
              {result.error && <p className="text-red-700">Erreur : {result.error}</p>}
              {result.result != null && (
                <pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded bg-neutral-50 p-2 text-xs">
                  {typeof result.result === "string" ? result.result : JSON.stringify(result.result, null, 2)}
                </pre>
              )}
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
