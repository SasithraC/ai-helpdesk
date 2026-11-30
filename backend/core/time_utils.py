from datetime import datetime, timezone
from typing import Annotated

from pydantic import PlainSerializer


def _to_utc_iso(value: datetime) -> str:
    """DB times are stored in UTC without a timezone. Mark them as UTC so browsers convert them to local time."""
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.isoformat()


# Use this instead of `datetime` in response schemas, e.g. created_at: UTCDateTime -> "2026-11-02T05:32:00+00:00"
UTCDateTime = Annotated[datetime, PlainSerializer(_to_utc_iso, return_type=str)]
