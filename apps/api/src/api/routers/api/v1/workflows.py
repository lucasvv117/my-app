"""Trigger the app's workflows from the HTTP API, acting as the caller.

Mounted at ``/api/v1/workflows``. Each route starts a workflow execution on the app's
worker deployment through :func:`mistralai_capabilities.workflows.client.start_workflow`,
which uses the caller's credential (the gateway token) so an ``on_behalf_of`` workflow runs
as the requesting user and its connectors resolve that user's stored credentials.
"""

from fastapi import APIRouter
from mistralai_capabilities.workflows.client import WorkflowRun, start_workflow
from pydantic import BaseModel, Field
from worker.workflows.pr_summary import PrSummaryInput, PrSummaryOutput

router = APIRouter()


class PrSummaryRequest(BaseModel):
    repo: str = Field(default="lucasvanviet/my-app", description="GitHub repository as owner/repo")
    state: str = Field(default="open", description="Pull request state filter: open, closed or all")
    max_prs: int = Field(default=10, ge=1, le=50, description="Maximum number of PRs to include")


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
        PrSummaryInput(repo=body.repo, state=body.state, max_prs=body.max_prs),
        wait_for_result=False,
    )
    return PrSummaryResponse(execution_id=run.execution_id)
