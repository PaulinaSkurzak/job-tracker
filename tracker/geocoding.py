"""Turn a location typed on an application ("Boston, MA") into map coordinates.

Lookups use OpenStreetMap's free Nominatim service. Every answer, including "not found", is saved in the
Place table, so each distinct location is looked up at most once. That keeps the app well inside Nominatim's
usage policy (at most 1 request per second, with an identifying User-Agent) and makes the dashboard fast:
building the map never calls the network, it only reads Place rows.

Only the location text is sent, never anything else about the application.
"""

import json
import logging
import re
import time
import urllib.parse
import urllib.request

from django.conf import settings

from .models import Place

log = logging.getLogger(__name__)

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
USER_AGENT = "job-tracker-portfolio-app/1.0"  # Nominatim asks every client to identify itself
TIMEOUT_SECONDS = 5

# Words that describe the work arrangement, not a place, plus a lowercase "or"/"and" joining them to the place:
# "Boston, MA (Hybrid)" and "Remote or Boston, MA" are both looked up as Boston. The joining words must be
# lowercase ((?-i:...)), so the state abbreviation in "Portland, OR" is never mistaken for "or".
_NOT_A_PLACE = re.compile(
    r"(?:\b(?-i:or|and)\s+)?\b(?:remote|hybrid|on[- ]?site|in[- ]?office|in[- ]?person)\b(?:\s+(?-i:or|and)\b)?",
    re.IGNORECASE,
)
_EDGES = re.compile(r"^[\s,\-–|/]+|[\s,\-–|/]+$")  # separators left dangling at either end


def place_key(location):
    """The text that is actually looked up, or "" when there is nothing to put on a map.

    Lowercased, with work-arrangement words, brackets and dangling separators removed, so "Boston, MA",
    "boston, ma (Hybrid)" and "Boston, MA - On-site" share one Place row. "Remote" alone, or blank, has no key.
    """
    text = re.sub(r"[()\[\]]", " ", location or "")
    text = _NOT_A_PLACE.sub(" ", text)
    text = re.sub(r"\s*,\s*", ", ", text)
    text = re.sub(r"\s+", " ", text)
    return _EDGES.sub("", text).lower()


def _nominatim(query):
    """Ask Nominatim for the best match. Returns (latitude, longitude, display_name), or None if not found.

    Network and server errors are raised, so the caller can tell "not found" (worth remembering) from
    "could not ask" (worth retrying later).
    """
    params = urllib.parse.urlencode({"q": query, "format": "jsonv2", "limit": 1})
    request = urllib.request.Request(f"{NOMINATIM_URL}?{params}", headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
        results = json.load(response)
    if not results:
        return None
    best = results[0]
    return float(best["lat"]), float(best["lon"]), best.get("display_name", "")


def place_for(location, fetch=None):
    """The Place for this location, looking it up the first time it is seen.

    Returns None when the location has no key (blank or remote-only), when lookups are switched off (tests,
    or GEOCODING_ENABLED=0), or when Nominatim could not be reached; the next save or the geocode_locations
    command tries again. A location Nominatim does not know is saved with empty coordinates, so it is not
    asked about again.
    """
    key = place_key(location)
    if not key:
        return None
    cached = Place.objects.filter(query=key).first()
    if cached or not settings.GEOCODING_ENABLED:
        return cached
    try:
        found = (fetch or _nominatim)(key)  # looked up at call time, so tests can replace _nominatim
    except Exception as error:  # noqa: BLE001 - any failure to look up must never block saving an application
        log.warning("Geocoding %r failed: %s", key, error)
        return None
    latitude, longitude, display_name = found or (None, None, "")
    return Place.objects.create(query=key, latitude=latitude, longitude=longitude, display_name=display_name)


def geocode_all(locations, fetch=None, pause=1.0, sleep=time.sleep):
    """Look up every location not yet in Place, one per `pause` seconds (Nominatim's limit). Returns the count."""
    looked_up = 0
    for key in sorted({place_key(loc) for loc in locations} - {""}):
        if Place.objects.filter(query=key).exists():
            continue
        if looked_up:
            sleep(pause)
        place_for(key, fetch=fetch)
        looked_up += 1
    return looked_up
