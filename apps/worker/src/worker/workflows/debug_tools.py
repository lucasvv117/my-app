"""Temporary debug workflow: list the tools exposed by the github_app and gmail connectors."""

import mistralai.workflows as workflows
from mistralai.workflows import Depends
from mistralai.workflows.plugins.mistralai.connectors import (
    ConnectorClient,
    connector,
    uses_connectors,
)
from pydantic import BaseModel

github = connector("github_app")
gmail = connector("gmail")


class DebugToolsOutput(BaseModel):
    github_tools: list[str]
    gmail_tools: list[str]


@workflows.activity(name="debug-list-github-tools")
async def list_github_tools(client: ConnectorClient = Depends(github)) -> list[str]:
    async with client.mcp_client() as mcp:
        tools = await mcp.list_tools()
        return sorted(t.name for t in tools.tools)


@workflows.activity(name="debug-list-gmail-tools")
async def list_gmail_tools(client: ConnectorClient = Depends(gmail)) -> list[str]:
    async with client.mcp_client() as mcp:
        tools = await mcp.list_tools()
        return sorted(t.name for t in tools.tools)


@workflows.workflow.define(name="debug-list-connector-tools", on_behalf_of=True)
@uses_connectors(github, gmail)
class DebugToolsWorkflow:
    @workflows.workflow.entrypoint
    async def run(self) -> DebugToolsOutput:
        gh = await list_github_tools()
        gm = await list_gmail_tools()
        return DebugToolsOutput(github_tools=gh, gmail_tools=gm)
