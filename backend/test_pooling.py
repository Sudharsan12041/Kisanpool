import os
import tempfile
import unittest
from contextlib import closing
from unittest.mock import patch

from database import create_tables, get_connection
from pooling import add_listing


class PoolingBoundaries(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        env = patch.dict(os.environ, KISANPOOL_DB=os.path.join(directory.name, "pool.db"))
        env.start()
        self.addCleanup(env.stop)
        create_tables()

    def test_distance_and_harvest_window(self):
        for crop, distance, day, joins in [
            ("Tomato", 15, "2026-06-13", True),
            ("Onion", 15.001, "2026-06-10", False),
            ("Potato", 1, "2026-06-06", False),
            ("Banana", 1, "2026-06-07", True),
        ]:
            with self.subTest(crop=crop), closing(get_connection()) as conn:
                first = add_listing(conn, crop, 500, "Coimbatore", "2026-06-10")
                with patch("pooling.haversine_km", return_value=distance):
                    second = add_listing(conn, crop, 500, "Peelamedu", day)
                self.assertEqual(first["lotId"] == second["lotId"], joins)

    def test_only_open_lots_accept_more_weight(self):
        with closing(get_connection()) as conn:
            def add(kg):
                return add_listing(conn, "Tomato", kg, "Coimbatore", "2026-06-10")

            first = add(1999)
            self.assertEqual(first["status"], "OPEN")
            full = add(1)
            self.assertEqual((full["lotId"], full["status"]), (first["lotId"], "READY"))
            extra = add(2001)
            self.assertNotEqual(extra["lotId"], full["lotId"])
            self.assertEqual((extra["totalKg"], extra["status"]), (2001, "READY"))
