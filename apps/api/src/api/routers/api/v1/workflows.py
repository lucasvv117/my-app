"""Trigger the app's workflows from the HTTP API, acting as the caller.

Mounted at ``/api/v1/workflows``. Each route starts a workflow execution on the app's
worker deployment through :func:`mistralai_capabilities.workflows.client.start_workflow`,
which uses the caller's credential (the gateway token) so an ``on_behalf_of`` workflow runs
as the requesting user and its connectors resolve that user's stored credentials.
"""

from typing import Any

from fastapi import APIRouter
from mistralai_capabilities.workflows.client import WorkflowRun, start_workflow
from pydantic import BaseModel, Field
from utils.mistral import caller_mistral_client
from worker.workflows.pr_summary import PrSummaryInput, PrSummaryOutput

router = APIRouter()


class PrSummaryRequest(BaseModel):
    repo: str = Field(default="lucasvv117/my-app", description="GitHub repository as owner/repo")
    state: str = Field(default="open", description="Pull request state filter: open, closed or all")
    max_prs: int = Field(default=10, ge=1, le=50, description="Maximum number of PRs to include")
    recipient: str = Field(description="Email address the Gmail draft is addressed to")


class PrSummaryResponse(BaseModel):
    execution_id: str
    workflow: str = "pr-summary-gmail-draft"


@router.post(
    "/pr-summary",
    operation_id="workflows_pr_summary",
    summary="List a repo's PRs on GitHub and draft a Gmail recap",
    response_model=PrSummaryResponse,
)
async def trigger_pr_summary(body: PrSummaryRequest) -> PrSummaryResponse:
    """Start a ``pr-summary-gmail-draft`` execution; returns immediately with the execution id."""
    from worker.workflows.pr_summary import PrSummaryWorkflow

    run: WorkflowRun = await start_workflow(
        PrSummaryWorkflow,
        PrSummaryInput(repo=body.repo, state=body.state, max_prs=body.max_prs, recipient=body.recipient),
        wait_for_result=False,
    )
    return PrSummaryResponse(execution_id=run.execution_id)


class ExecutionStatusResponse(BaseModel):
    """Live status of a workflow execution, as the platform reports it."""

    execution_id: str
    workflow: str | None = None
    status: str
    error: str | None = None
    result: Any = None
    start_time: str | None = None
    end_time: str | None = None


@router.get(
    "/executions/{execution_id}",
    operation_id="workflows_execution_status",
    summary="Poll a workflow execution's status",
    response_model=ExecutionStatusResponse,
)
async def execution_status(execution_id: str) -> ExecutionStatusResponse:
    """Read one execution's status as the caller who started it (``on_behalf_of`` runs are
    visible to their triggering user)."""
    client = caller_mistral_client(require_caller=True)
    execution = await client.workflows.executions.get_workflow_execution_async(execution_id=execution_id)
    result = execution.result
    if hasattr(result, "model_dump"):
        result = result.model_dump(mode="json")
    return ExecutionStatusResponse(
        execution_id=execution.execution_id,
        workflow=execution.workflow_name,
        status=str(execution.status),
        error=str(execution.error) if execution.error is not None else None,
        result=result,
        start_time=execution.start_time.isoformat() if execution.start_time else None,
        end_time=execution.end_time.isoformat() if execution.end_time else None,
    )


class ExecutionEvent(BaseModel):
    """One event of an execution's history, flattened for the UI."""

    event_id: str
    event_type: str
    time: str | None = None
    detail: str | None = None
    auth_url: str | None = None


class ExecutionHistoryResponse(BaseModel):
    execution_id: str
    events: list[ExecutionEvent]


def _flatten_event(raw: dict[str, Any]) -> ExecutionEvent:
    attrs = next((v for k, v in raw.items() if k.endswith("EventAttributes")), {})
    detail: str | None = None
    auth_url: str | None = None
    failure = attrs.get("failure")
    if isinstance(failure, dict) and failure.get("message"):
        detail = str(failure["message"])[:2000]
    marker = attrs.get("markerName")
    if marker and "connector_auth" in str(marker):
        details = attrs.get("details") or {}
        for payload in details.get("payloads", []) if isinstance(details, dict) else []:
            if isinstance(payload, dict) and payload.get("auth_url"):
                auth_url = str(payload["auth_url"])
    activity = attrs.get("activityType") or {}
    if isinstance(activity, dict) and activity.get("name"):
        detail = f"{activity['name']}: {detail}" if detail else str(activity["name"])
    return ExecutionEvent(
        event_id=str(raw.get("eventId", "")),
        event_type=str(raw.get("eventType", "")),
        time=raw.get("eventTime"),
        detail=detail,
        auth_url=auth_url,
    )


@router.get(
    "/executions/{execution_id}/history",
    operation_id="workflows_execution_history",
    summary="Recent events of a workflow execution (activity failures, connector auth URLs)",
    response_model=ExecutionHistoryResponse,
)
async def execution_history(execution_id: str) -> ExecutionHistoryResponse:
    """Read the execution history as the caller who started it and flatten the events the UI shows."""
    client = caller_mistral_client(require_caller=True)
    history = await client.workflows.executions.get_workflow_execution_history_async(execution_id=execution_id)
    raw_events = history.get("events", []) if isinstance(history, dict) else getattr(history, "events", [])
    events = [_flatten_event(e) for e in raw_events]
    return ExecutionHistoryResponse(execution_id=execution_id, events=events)
