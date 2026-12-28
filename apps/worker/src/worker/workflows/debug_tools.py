"""Temporary debug workflow: probe real connector tool calls with candidate arguments."""

import json
from typing import Any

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


class DebugProbeOutput(BaseModel):
    github_result: dict[str, Any]
    gmail_result: dict[str, Any]


@workflows.activity(name="probe-github")
async def probe_github(client: ConnectorClient = Depends(github)) -> dict[str, Any]:
    try:
        result = await client.call_tool(
            tool_name="list_pull_requests",
            arguments={"owner": "lucasvanviet", "repo": "my-app", "state": "open", "per_page": 5},
        )
        return {"ok": True, "result": json.loads(result["content"][0]["text"]) if isinstance(result, dict) and result.get("content") else result}
    except Exception as e:
        return {"ok": False, "error": str(e)[:2000]}


@workflows.activity(name="probe-gmail")
async def probe_gmail(client: ConnectorClient = Depends(gmail)) -> dict[str, Any]:
    try:
        result = await client.call_tool(
            tool_name="create_draft",
            arguments={"to": "me", "subject": "debug test", "body": "debug"},
        )
        return {"ok": True, "result": json.loads(result["content"][0]["text"]) if isinstance(result, dict) and result.get("content") else result}
    except Exception as e:
        return {"ok": False, "error": str(e)[:2000]}


@workflows.workflow.define(name="debug-list-connector-tools", on_behalf_of=True)
@uses_connectors(github, gmail)
class DebugToolsWorkflow:
    @workflows.workflow.entrypoint
    async def run(self) -> DebugProbeOutput:
        gh = await probe_github()
        gm = await probe_gmail()
        return DebugProbeOutput(github_result=gh, gmail_result=gm)
