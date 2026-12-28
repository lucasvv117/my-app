#!/usr/bin/env python3
"""Run the ``pr-summary-gmail-draft`` workflow from the terminal.

Usage (from the repo root):

    bash tools/uv.sh run --all-packages python tools/run_pr_summary.py \
        --recipient toi@gmail.com [--repo lucasvv117/my-app] [--state open] [--max-prs 10]

Reads MISTRAL_API_KEY from the repo-root .env, starts the execution on the app's
worker deployment, and polls until it finishes, printing activity failures if any.
"""

import argparse
import json
import os
import sys
import time
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

from mistralai.client import Mistral  # noqa: E402

TERMINAL = {"COMPLETED", "FAILED", "CANCELED", "TERMINATED", "TIMED_OUT", "CONTINUED_AS_NEW"}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--recipient", required=True, help="Email address the Gmail draft is addressed to")
    parser.add_argument("--repo", default="lucasvv117/my-app", help="GitHub repository as owner/repo")
    parser.add_argument("--state", default="open", choices=["open", "closed", "all"])
    parser.add_argument("--max-prs", type=int, default=10)
    parser.add_argument("--deployment", default="my-app-worker")
    parser.add_argument("--no-wait", action="store_true", help="Return right after starting")
    args = parser.parse_args()

    client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])
    execution = client.workflows.execute_workflow(
        workflow_identifier="pr-summary-gmail-draft",
        input={
            "repo": args.repo,
            "state": args.state,
            "max_prs": args.max_prs,
            "recipient": args.recipient,
        },
        deployment_name=args.deployment,
    )
    eid = execution.execution_id
    print(f"execution_id: {eid}")
    if args.no_wait:
        return 0

    while True:
        time.sleep(3)
        ex = client.workflows.executions.get_workflow_execution(execution_id=eid)
        status = str(ex.status)
        if status not in TERMINAL:
            print(f"  ... {status}", flush=True)
            continue
        print(f"status: {status}")
        if ex.result is not None:
            print(json.dumps(ex.result, default=str, ensure_ascii=False, indent=2))
        if status != "COMPLETED":
            history = client.workflows.executions.get_workflow_execution_history(execution_id=eid)
            for event in history.get("events", []):
                if "FAILED" in event.get("eventType", ""):
                    attrs = next((v for k, v in event.items() if k.endswith("EventAttributes")), {})
                    failure = attrs.get("failure") or {}
                    info = failure.get("applicationFailureInfo") or {}
                    print(f"FAILED: {failure.get('message')}", file=sys.stderr)
                    print(f"  detail: {json.dumps(info, default=str)[:800]}", file=sys.stderr)
            return 1
        return 0


if __name__ == "__main__":
    sys.exit(main())
