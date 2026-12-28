"""Versioned, caller-authenticated API: every route here acts as the requesting user.

``dependencies`` cascades to every module in this subtree, so a route that forgets to declare
its own rule still requires a caller. The gateway token middleware installs the caller
credential provider; :func:`require_caller` raises ``CallerNotAuthenticatedError`` when a
request arrives without one.
"""

from fastapi import params
from utils.mistral import caller_mistral_client

segment = "v1"


def require_caller() -> None:
    """Reject the request unless a gateway caller token is present."""
    caller_mistral_client(require_caller=True)


dependencies: tuple[params.Depends, ...] = (params.Depends(require_caller),)
