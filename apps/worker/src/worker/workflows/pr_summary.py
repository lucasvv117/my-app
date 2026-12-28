"""Workflow ``pr-summary-gmail-draft``: list a repo's pull requests on GitHub,
summarize them in French, and create a Gmail draft with the summary.

Runs on behalf of the triggering user (``on_behalf_of=True``), so the GitHub and Gmail
connectors resolve that user's stored credentials; the OAuth flow happens automatically at
execution time when a connector has no credentials yet.

Implemented as plain activities (connector tool calls + one chat completion) rather than a
durable agent: creating agents is not enabled on every organization, while activities only
need chat completions and connector calls.
"""

import json
from typing import Any

import mistralai.workflows as workflows
from mistralai.workflows import Depends
from mistralai.workflows.client import get_mistral_client
from mistralai.workflows.plugins.mistralai.connectors import (
    ConnectorClient,
    connector,
    uses_connectors,
)
from pydantic import BaseModel, Field

github = connector("github_app")
gmail = connector("gmail")


class PrSummaryInput(BaseModel):
    """Input of the ``pr-summary-gmail-draft`` workflow."""

    repo: str = Field(default="lucasvv117/my-app", description="GitHub repository as owner/repo")
    state: str = Field(default="open", description="Pull request state filter: open, closed or all")
    max_prs: int = Field(default=10, description="Maximum number of pull requests to include")
    recipient: str = Field(description="Email address the Gmail draft is addressed to")


class PrSummaryOutput(BaseModel):
    """Result of the ``pr-summary-gmail-draft`` workflow."""

    recap: str
    pr_count: int
    draft_created: bool


def _mcp_json(result: Any) -> Any:
    """``ConnectorClient.call_tool`` returns the raw MCP result; the payload is JSON text."""
    if isinstance(result, dict) and isinstance(result.get("content"), list):
        first = result["content"][0]
        if isinstance(first, dict) and first.get("type") == "text":
            return json.loads(first["text"])
    return result


@workflows.activity(name="github-list-prs")
async def list_prs(
    repo: str,
    state: str,
    max_prs: int,
    client: ConnectorClient = Depends(github),
) -> list[dict[str, Any]]:
    """List the repo's pull requests through the GitHub connector and compact them."""
    owner, _, name = repo.partition("/")
    gh_state = "all" if state == "all" else state
    result = await client.call_tool(
        tool_name="list_pull_requests",
        arguments={"owner": owner, "repo": name, "state": gh_state, "per_page": max_prs},
    )
    data = _mcp_json(result)
    items = data if isinstance(data, list) else data.get("items", [])
    prs: list[dict[str, Any]] = []
    for item in items[:max_prs]:
        prs.append(
            {
                "number": item.get("number"),
                "title": item.get("title"),
                "author": (item.get("user") or {}).get("login"),
                "state": item.get("state"),
                "url": item.get("html_url"),
            }
        )
    return prs


@workflows.activity(name="summarize-prs")
async def summarize_prs(repo: str, prs: list[dict[str, Any]]) -> str:
    """One chat completion (no agent creation) writing the French recap."""
    client = get_mistral_client()
    listing = "\n".join(
        f"- PR #{p['number']} [{p['state']}] {p['title']} par {p['author']} — {p['url']}" for p in prs
    ) or "(aucune pull request)"
    response = await client.chat.complete_async(
        model="mistral-medium-latest",
        messages=[
            {
                "role": "system",
                "content": "Tu es un assistant concis. Tu rédiges en français.",
            },
            {
                "role": "user",
                "content": (
                    f"Voici les pull requests du repo {repo} :\n{listing}\n\n"
                    "Rédige un récap en français, une ligne par PR (numéro, titre, auteur, lien). "
                    "Pas d'introduction, pas de conclusion, juste la liste."
                ),
            },
        ],
    )
    return response.choices[0].message.content or ""


@workflows.activity(name="gmail-create-draft")
async def create_gmail_draft(
    recipient: str,
    subject: str,
    body: str,
    client: ConnectorClient = Depends(gmail),
) -> dict[str, Any]:
    """Create a Gmail draft (never send) addressed to the given recipient."""
    result = await client.call_tool(
        tool_name="create_draft",
        arguments={"to": [recipient], "subject": subject, "body": body},
    )
    data = _mcp_json(result)
    return data if isinstance(data, dict) else {"raw": data}


@workflows.workflow.define(name="pr-summary-gmail-draft", on_behalf_of=True)
@uses_connectors(github, gmail)
class PrSummaryWorkflow:
    @workflows.workflow.entrypoint
    async def run(self, inp: PrSummaryInput) -> PrSummaryOutput:
        prs = await list_prs(inp.repo, inp.state, inp.max_prs)
        recap = await summarize_prs(inp.repo, prs)
        await create_gmail_draft(inp.recipient, f"Récap PR — {inp.repo}", recap)
        return PrSummaryOutput(recap=recap, pr_count=len(prs), draft_created=True)
