"""Run from backend with python -m unittest test_order_flow."""
import json
import os
import secrets
import socket
import tempfile
import threading
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from http.cookiejar import CookieJar
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import build_opener, HTTPCookieProcessor, Request

import uvicorn

from accounts import Credentials, create_account
from database import create_tables, get_connection


class OrderFlow(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        env = patch.dict(os.environ, KISANPOOL_DB=os.path.join(tmp.name, "flow.db"))
        env.start()
        self.addCleanup(env.stop)
        create_tables()
        from main import app
        sock = socket.socket()
        sock.bind(("127.0.0.1", 0))
        self.base = f"http://127.0.0.1:{sock.getsockname()[1]}"
        server = uvicorn.Server(uvicorn.Config(app, log_level="error"))
        thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
        thread.start()

        def stop():
            server.should_exit = True
            thread.join(5)
            sock.close()
        self.addCleanup(stop)
        deadline = time.monotonic() + 5
        while not server.started and time.monotonic() < deadline:
            time.sleep(.02)
        self.assertTrue(server.started)

    def client(self):
        return build_opener(HTTPCookieProcessor(CookieJar()))

    def request(self, client, path, body=None, status=200):
        req = Request(self.base + path, data=json.dumps(body).encode() if body is not None else None,
                      headers={"Content-Type": "application/json", "X-KisanPool-Request": "1"})
        try:
            response = client.open(req, timeout=5)
        except HTTPError as err:
            response = err
        with response:
            data = json.load(response)
            if status is None:
                return response.status, data
            self.assertEqual(response.status, status, data.get("detail") if isinstance(data, dict) else None)
            return data

    def test_farmers_only_see_their_contributions_to_shared_lot(self):
        clients = [self.client(), self.client()]
        passwords = [secrets.token_urlsafe(18) for _ in clients]
        for i, client in enumerate(clients):
            self.request(client, "/auth/register", {
                "username": f"grower{i}", "role": "farmer", "password": passwords[i],
            })
        listing = dict(crop="Banana", quantityKg=500, location="Coimbatore", harvestDate="2026-12-26")
        first = self.request(clients[0], "/listings", listing)
        second = self.request(clients[1], "/listings", dict(listing, quantityKg=1500, location="Peelamedu"))
        self.assertEqual(first["lotId"], second["lotId"])
        for client, quantity, village in zip(clients, (500, 1500), ("Coimbatore", "Peelamedu")):
            rows = self.request(client, "/listings")
            self.assertEqual([(r["quantityKg"], r["village"], r["status"]) for r in rows],
                             [(quantity, village, "READY")])
        self.assertEqual(self.request(clients[0], "/lots")[0]["farmers"], 2)
        buyer, agent = self.client(), self.client()
        self.request(buyer, "/auth/register", dict(username="buyer", role="buyer", password=passwords[0]))
        agent_login = dict(username="agent", role="agent", password=passwords[1])
        with closing(get_connection()) as conn:
            create_account(conn, Credentials(**agent_login))
        self.request(agent, "/auth/login", agent_login)
        order = self.request(buyer, "/orders", dict(lotId=first["lotId"], agentId=self.request(buyer, "/agents")[0]["id"]))
        for client in clients:
            self.assertIsNone(self.request(client, "/listings")[0]["simulatedPayout"])
        confirm = f"/orders/{order['orderId']}/confirm"
        self.request(agent, confirm, {"otp": order["otp"]})
        self.request(agent, confirm, {"otp": order["otp"]}, 409)
        with patch.dict("pricing.PRICE_RANGES", Banana=(40, 48)):
            for client, expected in zip(clients, (14000, 42000)):
                rows = self.request(client, "/listings")
                self.assertEqual([r["simulatedPayout"] for r in rows], [expected])
                self.assertEqual(self.request(client, "/listings"), rows)
        with closing(get_connection()) as conn, conn:
            conn.execute("UPDATE orders SET unit_price=NULL WHERE id=?", (order["orderId"],))
        self.assertIsNone(self.request(clients[0], "/listings")[0]["simulatedPayout"])

    def test_harvest_to_delivery(self):
        farmer, buyer, other, agent, outsider = [self.client() for _ in range(5)]
        password = secrets.token_urlsafe(18)
        def credentials(name, role):
            return dict(username=name, password=password, role=role)
        for client, name in [(buyer, "buyer1"), (other, "buyer2")]:
            self.request(client, "/auth/register", credentials(name, "buyer"))
        self.request(outsider, "/auth/register", credentials("agent1", "agent"), 403)
        for client, name in [(agent, "agent1"), (outsider, "agent2")]:
            body = credentials(name, "agent")
            with closing(get_connection()) as conn:
                create_account(conn, Credentials(**body))
            self.request(client, "/auth/login", body)
        agent_id = self.request(buyer, "/agents")[0]["id"]
        listing = dict(crop="Tomato", quantityKg=800, location="Coimbatore", harvestDate="2026-12-26")
        guest = self.client()
        self.request(guest, "/listings", listing, 401)
        self.request(guest, "/listings", status=401)
        self.request(buyer, "/listings", listing, 403)
        self.request(agent, "/listings", status=403)
        second_farmer = self.client()
        self.request(second_farmer, "/auth/register", credentials("farmer2", "farmer"))
        farmer_login = credentials("farmer1", "farmer")
        self.request(farmer, "/auth/register", farmer_login)
        lot = self.request(farmer, "/listings", listing)
        self.assertEqual(lot["status"], "OPEN")
        self.assertEqual(self.request(farmer, "/listings")[0]["status"], "OPEN")
        self.assertEqual(self.request(second_farmer, "/listings"), [])
        body = dict(lotId=lot["lotId"], agentId=agent_id)
        self.request(buyer, "/orders", body, 409)
        lot = self.request(farmer, "/listings", dict(listing, quantityKg=1200, location="Peelamedu"))
        self.assertEqual((lot["lotId"], lot["totalKg"], lot["status"]), (body["lotId"], 2000, "READY"))
        self.request(farmer, "/auth/logout", {})
        self.request(farmer, "/auth/login", farmer_login)
        history = self.request(farmer, "/listings")
        self.assertEqual([(r["quantityKg"], r["village"], r["status"]) for r in history],
                         [(1200, "Peelamedu", "READY"), (800, "Coimbatore", "READY")])
        self.assertEqual(self.request(farmer, "/lots")[0]["farmers"], 1)
        self.request(farmer, "/orders", body, 403)
        self.request(buyer, "/orders", dict(body, agentId=-1), 422)
        self.request(buyer, "/orders", dict(body, expectedUnitPrice=21), 409)
        body["expectedUnitPrice"] = 22
        self.request(agent, "/orders", body, 403)
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(lambda c: self.request(c, "/orders", body, status=None), [buyer, other]))
        self.assertEqual(sorted(status for status, _ in results), [200, 409])
        winner = 0 if results[0][0] == 200 else 1
        if winner:
            buyer, other = other, buyer
        result = results[winner][1]
        self.request(other, "/orders", body, 409)
        url = f"/orders/{result['orderId']}"
        summary = {"orderId": result["orderId"], "crop": "Tomato", "village": "Coimbatore"}
        self.assertEqual(self.request(agent, "/deliveries"), [dict(summary, status="PENDING")])
        self.assertEqual(self.request(outsider, "/deliveries"), [])
        self.request(buyer, "/deliveries", status=403)
        self.request(guest, "/deliveries", status=401)
        confirm = url + "/confirm"
        code = {"otp": result["otp"]}
        wrong = {"otp": f"{(int(code['otp'])+1)%10000:04d}"}
        self.assertEqual(self.request(buyer, url)["otp"], code["otp"])
        self.request(other, url, status=404)
        self.request(agent, url, status=403)
        self.request(guest, url, status=401)
        self.request(outsider, confirm, code, 404)
        self.request(buyer, confirm, code, 403)
        for _ in range(4):
            self.request(agent, confirm, wrong, 400)
        self.request(agent, confirm, wrong, 429)
        self.request(agent, confirm, code, 429)
        with closing(get_connection()) as conn, conn:
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM orders").fetchone()[0], 1)
            conn.execute("UPDATE orders SET retry_at=? WHERE id=?", (int(time.time())-1, result["orderId"]))
        self.assertEqual(self.request(agent, confirm, code)["status"], "DELIVERED")
        self.request(agent, confirm, code, 409)
        self.assertEqual(self.request(agent, "/deliveries"), [dict(summary, status="DELIVERED")])
        self.assertEqual([r["status"] for r in self.request(farmer, "/listings")], ["ORDERED", "ORDERED"])
        self.assertEqual(self.request(second_farmer, "/listings"), [])
        with patch.dict("pricing.PRICE_RANGES", Tomato=(30, 40)):
            final = self.request(buyer, url)
        self.assertEqual((final["unitPrice"], final["totalPrice"]), (22, 44000))
        self.assertEqual((final["quantityKg"], final["status"], final["otp"]), (2000, "DELIVERED", None))
        self.assertEqual(self.request(buyer, "/orders"), [{
            "orderId": result["orderId"], "status": "DELIVERED", "crop": "Tomato", "village": "Coimbatore",
        }])
        self.assertEqual(self.request(other, "/orders"), [])
        self.request(agent, "/orders", status=403)
        self.request(guest, "/orders", status=401)
        self.request(buyer, "/auth/logout", {})
        self.request(buyer, url, status=401)
