import secrets
import time

from fastapi import HTTPException
from pricing import PRICE_RANGES, sale_price

# Which status may follow which. Grading (Member 3) and escrow release
# (Member 4) will use this same table in later steps.
ALLOWED_NEXT = {
    "ESCROW_HELD": ["PICKUP_SCHEDULED", "DELIVERED"],
    "PICKUP_SCHEDULED": ["DELIVERED"],
    "DELIVERED": ["GRADED"],
    "GRADED": ["PAYMENT_RELEASED"],
    "PAYMENT_RELEASED": [],
}


def _get_order_row(conn, order_id):
    row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Order not found")
    return row


def set_status(conn, order_id, new_status):
    """Move an order to new_status, but only if that move is allowed."""
    order = _get_order_row(conn, order_id)
    if new_status not in ALLOWED_NEXT.get(order["status"], []):
        raise HTTPException(
            status_code=409,
            detail=f"Cannot move order from {order['status']} to {new_status}",
        )
    conn.execute("UPDATE orders SET status = ? WHERE id = ?", (new_status, order_id))
    conn.commit()


def create_order(conn, lot_id, buyer_id, agent_id, expected_unit_price=None):
    with conn:
        reserved = conn.execute("UPDATE lots SET status='ORDERED' WHERE id=? AND status='READY'", (lot_id,))
        if not reserved.rowcount:
            if not conn.execute("SELECT 1 FROM lots WHERE id=?", (lot_id,)).fetchone():
                raise HTTPException(404, "Lot not found")
            raise HTTPException(409, "Only ready lots can be ordered.")
        if not conn.execute("SELECT 1 FROM accounts WHERE id=? AND role='agent'", (agent_id,)).fetchone():
            raise HTTPException(422, "Choose an available delivery agent.")
        lot = conn.execute("""
            SELECT l.crop, SUM(s.quantity_kg) AS kg FROM lots l
            JOIN listings s ON s.lot_id=l.id WHERE l.id=? GROUP BY l.id
        """, (lot_id,)).fetchone()
        if not lot or lot["crop"] not in PRICE_RANGES:
            raise HTTPException(409, "Sale price unavailable.")
        unit_price = sale_price(lot["crop"])
        if expected_unit_price is not None and expected_unit_price != unit_price:
            raise HTTPException(409, "The price changed. Review the updated lot before ordering.")
        otp = f"{secrets.randbelow(10000):04d}"
        cur = conn.execute("""
            INSERT INTO orders(lot_id, owner_id, agent_id, status, otp, unit_price, quantity_kg)
            VALUES (?, ?, ?, 'ESCROW_HELD', ?, ?, ?)
        """, (lot_id, buyer_id, agent_id, otp, unit_price, lot["kg"]))
    return {"orderId": cur.lastrowid, "status": "ESCROW_HELD", "otp": otp}


def confirm_delivery(conn, order_id, otp, agent_id):
    conn.execute("BEGIN IMMEDIATE")
    order = _get_order_row(conn, order_id)
    if order["agent_id"] != agent_id:
        raise HTTPException(404, "Order not found")
    if "DELIVERED" not in ALLOWED_NEXT.get(order["status"], []):
        raise HTTPException(409, "Delivery already confirmed.")
    now = int(time.time())
    if order["retry_at"] > now:
        raise HTTPException(429, "Too many incorrect codes. Try again in 15 minutes.",
                            headers={"Retry-After": str(order["retry_at"] - now)})
    if not secrets.compare_digest(otp, order["otp"]):
        attempts = (0 if order["retry_at"] else order["attempts"]) + 1
        retry_at = now + 900 if attempts >= 5 else 0
        conn.execute("UPDATE orders SET attempts=?, retry_at=? WHERE id=?", (attempts, retry_at, order_id))
        conn.commit()
        if retry_at:
            raise HTTPException(429, "Too many incorrect codes. Try again in 15 minutes.", headers={"Retry-After": "900"})
        raise HTTPException(400, "Incorrect delivery code.")
    conn.execute("UPDATE orders SET otp=NULL, attempts=0, retry_at=0 WHERE id=?", (order_id,))
    set_status(conn, order_id, "DELIVERED")
    return {"status": "DELIVERED"}


def get_order(conn, order_id, buyer_id):
    order = _get_order_row(conn, order_id)
    if order["owner_id"] != buyer_id:
        raise HTTPException(404, "Order not found")
    lot = conn.execute(
        """
        SELECT lots.crop, lots.village, lots.harvest_date,
               COALESCE(SUM(listings.quantity_kg), 0) AS total_kg
        FROM lots
        LEFT JOIN listings ON listings.lot_id = lots.id
        WHERE lots.id = ?
        GROUP BY lots.id
        """,
        (order["lot_id"],),
    ).fetchone()
    low, high = PRICE_RANGES.get(lot["crop"], (0, 0))
    return {
        "orderId": order["id"],
        "lotId": order["lot_id"],
        "status": order["status"],
        "otp": order["otp"],
        "crop": lot["crop"],
        "village": lot["village"],
        "harvestDate": lot["harvest_date"],
        "quantityKg": order["quantity_kg"] or lot["total_kg"],
        "unitPrice": order["unit_price"],
        "totalPrice": order["unit_price"] * order["quantity_kg"] if order["unit_price"] is not None else None,
        "priceMin": low,
        "priceMax": high,
    }