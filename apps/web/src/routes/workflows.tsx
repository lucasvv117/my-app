import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { workflowsPrSummary } from "@/api/generated/sdk.gen";
import type { WorkflowsPrSummaryResponses } from "@/api/generated/types.gen";
import { unwrap } from "@/api/unwrap";

type PrSummaryResult = WorkflowsPrSummaryResponses[200];

const WorkflowsPage = () => {
  const [repo, setRepo] = useState("lucasvanviet/my-app");
  const [state, setState] = useState("open");
  const [maxPrs, setMaxPrs] = useState(10);

  const mutation = useMutation({
    mutationFn: async () =>
      unwrap(
        workflowsPrSummary({
          body: { repo, state, max_prs: maxPrs },
          throwOnError: true,
        })
      ),
  });

  const result = mutation.data as PrSummaryResult | undefined;

  return (
    <main className="mx-auto flex min-h-full max-w-2xl flex-col justify-center gap-6 p-8">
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

      {result && (
        <div className="rounded border border-green-300 bg-green-50 p-4 text-sm">
          <p className="font-medium">Workflow déclenché : {result.workflow}</p>
          <p className="break-all text-neutral-600">Execution id : {result.execution_id}</p>
          <p className="mt-2 text-neutral-600">
            Le brouillon Gmail sera créé dans ta boîte. Vérifie tes brouillons Gmail.
          </p>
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
