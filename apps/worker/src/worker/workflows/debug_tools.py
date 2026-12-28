"""Temporary debug workflow: list the tools exposed by the github_app and gmail connectors, with schemas."""

import json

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
    github_tools: list[dict]
    gmail_tools: list[dict]


def _tools_payload(mcp) -> list[dict]:
    out = []
    for t in mcp.tools:
        try:
            schema = getattr(t, "inputSchema", None) or {}
            props = schema.get("properties", {}) if isinstance(schema, dict) else {}
            out.append({
                "name": t.name,
                "required": schema.get("required", []) if isinstance(schema, dict) else [],
                "props": sorted(props.keys()) if isinstance(props, dict) else [],
            })
        except Exception as e:
            out.append({"name": t.name, "error": str(e)})
    return out


@workflows.activity(name="debug-list-github-tools")
async def list_github_tools(client: ConnectorClient = Depends(github)) -> list[dict]:
    async with client.mcp_client() as mcp:
        tools = await mcp.list_tools()
        return _tools_payload(tools)


@workflows.activity(name="debug-list-gmail-tools")
async def list_gmail_tools(client: ConnectorClient = Depends(gmail)) -> list[dict]:
    async with client.mcp_client() as mcp:
        tools = await mcp.list_tools()
        return _tools_payload(tools)


@workflows.workflow.define(name="debug-list-connector-tools", on_behalf_of=True)
@uses_connectors(github, gmail)
class DebugToolsWorkflow:
    @workflows.workflow.entrypoint
    async def run(self) -> DebugToolsOutput:
        gh = await list_github_tools()
        gm = await list_gmail_tools()
        return DebugToolsOutput(github_tools=gh, gmail_tools=gm)
