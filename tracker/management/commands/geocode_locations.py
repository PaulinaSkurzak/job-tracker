"""Look up every application location that is not on the map yet.

    docker compose exec web python manage.py geocode_locations

Run it after deploying the map, after loading demo data, or if OpenStreetMap was unreachable when an
application was saved. Lookups are spaced one second apart, as OpenStreetMap's usage policy asks.
"""

from django.core.management.base import BaseCommand

from tracker import geocoding
from tracker.models import Application


class Command(BaseCommand):
    help = "Look up map coordinates for application locations that have not been looked up yet."

    def handle(self, *args, **options):
        locations = Application.objects.values_list("location", flat=True)
        count = geocoding.geocode_all(locations)
        self.stdout.write(self.style.SUCCESS(f"Looked up {count} new location{'' if count == 1 else 's'}."))
