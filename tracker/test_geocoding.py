import io
import json
from unittest import mock

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase, override_settings
from django.urls import reverse
from rest_framework.test import APIClient

from . import geocoding
from .dashboard import job_map
from .models import Application, Company, Place

BOSTON = (42.36, -71.06, "Boston, Suffolk County, Massachusetts, United States")


class FakeLookup:
    """Stands in for Nominatim: answers from a dict and records what it was asked."""

    def __init__(self, answers=None, error=None):
        self.answers = answers or {}
        self.error = error
        self.asked = []

    def __call__(self, query):
        self.asked.append(query)
        if self.error:
            raise self.error
        return self.answers.get(query)


def application(location, role="Data Co-op", company="Acme", status="saved"):
    return Application.objects.create(
        company=Company.objects.get_or_create(name=company)[0], role_title=role, location=location, status=status
    )


class PlaceKeyTests(SimpleTestCase):
    def test_variants_of_one_place_share_a_key(self):
        for text in ["Boston, MA", "boston,ma", "Boston, MA (Hybrid)", "Boston, MA - On-site", "Remote or Boston, MA"]:
            with self.subTest(text=text):
                self.assertEqual(geocoding.place_key(text), "boston, ma")

    def test_remote_and_blank_have_no_key(self):
        for text in ["", "Remote", "  (Remote) ", "Hybrid"]:
            with self.subTest(text=text):
                self.assertEqual(geocoding.place_key(text), "")

    def test_state_abbreviation_or_is_not_treated_as_the_word_or(self):
        self.assertEqual(geocoding.place_key("Portland, OR"), "portland, or")
        self.assertEqual(geocoding.place_key("Portland, OR (Remote)"), "portland, or")


@override_settings(GEOCODING_ENABLED=True)
class PlaceForTests(TestCase):
    def test_looks_up_once_and_reuses_the_answer(self):
        lookup = FakeLookup({"boston, ma": BOSTON})
        first = geocoding.place_for("Boston, MA", fetch=lookup)
        second = geocoding.place_for("boston, ma (Hybrid)", fetch=lookup)
        self.assertEqual(lookup.asked, ["boston, ma"])
        self.assertEqual(first, second)
        self.assertEqual((first.latitude, first.longitude), BOSTON[:2])

    def test_remembers_a_place_that_was_not_found(self):
        lookup = FakeLookup()
        place = geocoding.place_for("Atlantis", fetch=lookup)
        geocoding.place_for("Atlantis", fetch=lookup)
        self.assertIsNone(place.latitude)
        self.assertEqual(lookup.asked, ["atlantis"])

    def test_a_network_error_saves_nothing_so_the_next_try_asks_again(self):
        self.assertIsNone(geocoding.place_for("Boston, MA", fetch=FakeLookup(error=OSError("timed out"))))
        self.assertFalse(Place.objects.exists())

    def test_remote_is_never_looked_up(self):
        lookup = FakeLookup()
        self.assertIsNone(geocoding.place_for("Remote", fetch=lookup))
        self.assertEqual(lookup.asked, [])

    @override_settings(GEOCODING_ENABLED=False)
    def test_switched_off_means_no_lookups(self):
        lookup = FakeLookup({"boston, ma": BOSTON})
        self.assertIsNone(geocoding.place_for("Boston, MA", fetch=lookup))
        self.assertEqual(lookup.asked, [])

    def test_geocode_all_skips_known_places_and_waits_between_lookups(self):
        Place.objects.create(query="boston, ma", latitude=1, longitude=2)
        sleep = mock.Mock()
        lookup = FakeLookup({"chicago, il": (41.9, -87.6, ""), "denver, co": (39.7, -105.0, "")})
        locations = ["Boston, MA", "Chicago, IL", "Denver, CO", "Remote", ""]
        count = geocoding.geocode_all(locations, fetch=lookup, sleep=sleep)
        self.assertEqual(count, 2)
        self.assertEqual(lookup.asked, ["chicago, il", "denver, co"])
        sleep.assert_called_once_with(1.0)  # between the two lookups, not before the first


class NominatimTests(SimpleTestCase):
    def test_parses_the_best_match_and_identifies_the_app(self):
        body = json.dumps([{"lat": "42.36", "lon": "-71.06", "display_name": BOSTON[2]}]).encode()
        with mock.patch("urllib.request.urlopen", return_value=io.BytesIO(body)) as urlopen:
            self.assertEqual(geocoding._nominatim("boston, ma"), BOSTON)
        request = urlopen.call_args.args[0]
        self.assertIn("q=boston%2C+ma", request.full_url)
        self.assertEqual(request.get_header("User-agent"), geocoding.USER_AGENT)

    def test_no_results_means_not_found(self):
        with mock.patch("urllib.request.urlopen", return_value=io.BytesIO(b"[]")):
            self.assertIsNone(geocoding._nominatim("atlantis"))


@override_settings(GEOCODING_ENABLED=True)
class SaveTriggersLookupTests(TestCase):
    def test_creating_an_application_through_the_api_looks_up_its_location(self):
        client = APIClient()
        client.force_authenticate(get_user_model().objects.create_user("paulina"))
        with mock.patch.object(geocoding, "_nominatim", FakeLookup({"needham, ma": (42.28, -71.23, "Needham")})):
            response = client.post(
                reverse("api-application-list"),
                {"company_name": "Acme", "role_title": "Data Co-op", "location": "Needham, MA"},
                format="json",
            )
        self.assertEqual(response.status_code, 201)
        self.assertTrue(Place.objects.filter(query="needham, ma", latitude=42.28).exists())

    def test_a_failed_lookup_does_not_block_saving(self):
        client = APIClient()
        client.force_authenticate(get_user_model().objects.create_user("paulina"))
        with mock.patch.object(geocoding, "_nominatim", FakeLookup(error=OSError("down"))):
            response = client.post(
                reverse("api-application-list"),
                {"company_name": "Acme", "role_title": "Data Co-op", "location": "Needham, MA"},
                format="json",
            )
        self.assertEqual(response.status_code, 201)


class JobMapTests(TestCase):
    def test_groups_applications_by_place_and_lists_the_rest(self):
        Place.objects.create(query="boston, ma", latitude=42.36, longitude=-71.06)
        Place.objects.create(query="atlantis", latitude=None, longitude=None)  # looked up, not found
        a = application("Boston, MA", role="Data Co-op", company="Acme", status="interview")
        b = application("boston, ma (Hybrid)", role="ML Co-op", company="Bluefin")
        c = application("Remote", role="Analytics Co-op", company="Corvid")
        d = application("Atlantis", role="Ocean Co-op", company="Dune")
        e = application("Denver, CO", role="Platform Co-op", company="Ember")  # not looked up yet

        result = job_map()

        self.assertEqual(len(result["points"]), 1)
        boston = result["points"][0]
        self.assertEqual((boston["latitude"], boston["longitude"]), (42.36, -71.06))
        self.assertEqual([x["id"] for x in boston["applications"]], [a.id, b.id])
        self.assertEqual(boston["applications"][0]["status"], "interview")
        self.assertEqual([x["id"] for x in result["unplaced"]], [c.id, d.id, e.id])

    def test_dashboard_api_includes_the_map(self):
        client = APIClient()
        client.force_authenticate(get_user_model().objects.create_user("paulina"))
        Place.objects.create(query="boston, ma", latitude=42.36, longitude=-71.06)
        application("Boston, MA")
        data = client.get(reverse("api_dashboard")).json()
        self.assertEqual(data["job_map"]["points"][0]["location"], "Boston, MA")
        self.assertEqual(data["job_map"]["unplaced"], [])
