import unittest

from django.core.exceptions import ImproperlyConfigured

from database_config import postgres_database_config


class PostgresDatabaseConfigTests(unittest.TestCase):
    def test_parses_render_database_url_and_sslmode(self):
        config = postgres_database_config(
            "postgresql://shop%40user:p%40ss%3Aword@db.example.test:5433/shop%20db?sslmode=verify-full"
        )

        self.assertEqual(config["NAME"], "shop db")
        self.assertEqual(config["USER"], "shop@user")
        self.assertEqual(config["PASSWORD"], "p@ss:word")
        self.assertEqual(config["HOST"], "db.example.test")
        self.assertEqual(config["PORT"], "5433")
        self.assertEqual(config["OPTIONS"], {"sslmode": "verify-full"})

    def test_rejects_non_postgres_database_url(self):
        with self.assertRaises(ImproperlyConfigured):
            postgres_database_config("mysql://user:password@db.example.test/shop")

    def test_rejects_database_url_without_database_name(self):
        with self.assertRaises(ImproperlyConfigured):
            postgres_database_config("postgres://user:password@db.example.test/")
