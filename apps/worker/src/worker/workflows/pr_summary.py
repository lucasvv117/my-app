"""Workflow ``pr-summary-gmail-draft``: list a repo's open pull requests on GitHub,
summarize them in French with a durable agent, and create a Gmail draft with the summary.

Runs on behalf of the triggering user (``on_behalf_of=True``), so the GitHub and Gmail
connectors resolve that user's stored credentials; the OAuth flow happens automatically at
execution time when a connector has no credentials yet.
"""

import mistralai.client.models
import mistralai.workflows as workflows
import mistralai.workflows.plugins.mistralai as workflows_mistralai
from mistralai.workflows.plugins.mistralai.connectors import connector, uses_connectors
from pydantic import BaseModel, Field

github = connector("github_app")
gmail = connector("gmail")


class PrSummaryInput(BaseModel):
    """Input of the ``pr-summary-gmail-draft`` workflow."""

    repo: str = Field(default="lucasvanviet/my-app", description="GitHub repository as owner/repo")
    state: str = Field(default="open", description="Pull request state filter: open, closed or all")
    max_prs: int = Field(default=10, description="Maximum number of pull requests to include")


class PrSummaryOutput(BaseModel):
    """Result of the ``pr-summary-gmail-draft`` workflow."""

    recap: str
    draft_created: bool


@workflows.workflow.define(name="pr-summary-gmail-draft", on_behalf_of=True)
@uses_connectors(github, gmail)
class PrSummaryWorkflow:
    @workflows.workflow.entrypoint
    async def run(self, inp: PrSummaryInput) -> PrSummaryOutput:
        agent = workflows_mistralai.Agent(
            model="mistral-medium-latest",
            name="pr-recap-drafter",
            description="Summarizes GitHub pull requests and drafts a Gmail recap",
            instructions=(
                "You have access to GitHub and Gmail connectors. "
                f"1. List up to {inp.max_prs} pull requests of the repo '{inp.repo}' with state '{inp.state}' using the GitHub connector. "
                "2. Write a concise recap in French: for each PR, one line with its number, title, author, and a link. "
                "3. Create a Gmail draft (do NOT send) whose subject is 'Récap PR — {repo}' and whose body is the recap. "
                "4. Reply with a short confirmation that includes the recap text."
            ),
            connectors=[github, gmail],
        )
        outputs = await workflows_mistralai.Runner.run(
            agent=agent,
            inputs=f"Repo: {inp.repo}, state: {inp.state}, max: {inp.max_prs}",
            session=workflows_mistralai.RemoteSession(),
        )
        recap = "\n".join(
            output.text for output in outputs if isinstance(output, mistralai.client.models.TextChunk)
        )
        return PrSummaryOutput(recap=recap, draft_created=True)
