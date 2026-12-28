from contextlib import closing
from datetime import date
import os

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from starlette._utils import get_route_path
from accounts import router, require_role
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator
import uvicorn
import orders
from database import get_connection, create_tables
from pooling import add_listing, VILLAGES
from pricing import PRICE_RANGES, sale_price

create_tables()  # runs once when the server starts; does nothing if tables exist

app = FastAPI()
app.include_router(router)


@app.middleware("http")
async def protect_session(request: Request, call_next):
    path = get_route_path(request.scope)
    if request.method == "POST" and path.startswith(("/auth/", "/orders", "/listings")):
        if request.headers.get("X-KisanPool-Request") != "1":
            return JSONResponse({"detail": "Missing app request header."}, status_code=403)
    response = await call_next(request)
    if path.startswith(("/auth/", "/orders", "/session", "/agents", "/deliveries", "/listings")):
        response.headers["Cache-Control"] = "no-store"
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in os.getenv(
        "KISANPOOL_FRONTEND_ORIGINS", "http://localhost:5173"
    ).split(",") if origin.strip() and origin.strip() != "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class Listing(BaseModel):
    crop: str
    # Field(gt=0) means: must be greater than 0; le is the upper limit
    quantityKg: int = Field(gt=0, le=100000)
    location: str
    harvestDate: str

    @field_validator("crop")
    @classmethod
    def check_crop(cls, value):
        if value not in PRICE_RANGES:
            raise ValueError("Choose a supported crop")
        return value

    @field_validator("harvestDate")
    @classmethod
    def check_date(cls, v):
        # Raises an error (HTTP 422) unless the date looks like YYYY-MM-DD
        return date.fromisoformat(v).isoformat()


class OrderBody(BaseModel):
    lotId: int
    agentId: int
    expectedUnitPrice: int | None = Field(default=None, gt=0)


class OtpBody(BaseModel):
    # Exactly 4 digits, otherwise the request is refused with 422
    otp: str = Field(pattern=r"^[0-9]{4}$")


@app.get("/lots")
def get_lots():
    conn = get_connection()
    # Join each lot with its listings, then total the kg and count the farmers
    rows = conn.execute("""
        SELECT lots.id, lots.crop, lots.village, lots.threshold_kg, lots.status,
               lots.center_lat, lots.center_lng, lots.harvest_date,
               COALESCE(SUM(listings.quantity_kg), 0) AS total_kg,
               COUNT(DISTINCT listings.farmer_id) AS farmers
        FROM lots
        LEFT JOIN listings ON listings.lot_id = lots.id
        GROUP BY lots.id
    """).fetchall()
    conn.close()

    result = []
    for r in rows:
        low, high = PRICE_RANGES.get(r["crop"], (0, 0))
        result.append({
            "id": r["id"],
            "crop": r["crop"],
            "totalKg": r["total_kg"],
            "farmers": r["farmers"],
            "village": r["village"],
            "thresholdKg": r["threshold_kg"],
            "status": r["status"],
            "priceMin": low,
            "priceMax": high,
            "unitPrice": sale_price(r["crop"]) if r["crop"] in PRICE_RANGES else None,
            "latitude": r["center_lat"],
            "longitude": r["center_lng"],
            "harvestDate": r["harvest_date"],
        })
    return result


@app.get("/price")
def get_price(crop: str):
    if crop not in PRICE_RANGES:
        raise HTTPException(status_code=404, detail="No price range available for this crop")
    low, high = PRICE_RANGES[crop]
    return {
        "crop": crop,
        "min": low,
        "max": high,
        "type": "suggested",
        "historicalDataAvailable": False,
    }


@app.post("/listings")
def create_listing(listing: Listing, farmer=Depends(require_role("farmer"))):
    # Reject villages we have no coordinates for, instead of silently
    # treating them as Coimbatore
    if listing.location.strip().lower() not in VILLAGES:
        known = ", ".join(v.title() for v in VILLAGES)
        raise HTTPException(status_code=422, detail=f"Unknown village. Choose one of: {known}")

    with closing(get_connection()) as conn:
        result = add_listing(conn, listing.crop, listing.quantityKg, listing.location, listing.harvestDate, farmer)
    return {"success": True, **result}


@app.get("/listings")
def my_listings(farmer=Depends(require_role("farmer"))):
    with closing(get_connection()) as conn:
        rows = conn.execute("""
            SELECT s.id, s.crop, s.quantity_kg AS quantityKg, s.harvest_date AS harvestDate,
                   s.village, l.id AS lotId, l.status, o.unit_price AS unitPrice,
                   CASE WHEN o.status IN ('DELIVERED', 'GRADED', 'PAYMENT_RELEASED')
                        THEN s.quantity_kg * o.unit_price END AS simulatedPayout
            FROM listings s JOIN farmers f ON f.id=s.farmer_id JOIN lots l ON l.id=s.lot_id
            LEFT JOIN orders o ON o.lot_id=l.id
            WHERE f.account_id=? ORDER BY s.id DESC
        """, (farmer["id"],)).fetchall()
        return [dict(row) for row in rows]


@app.get("/deliveries")
def list_deliveries(agent=Depends(require_role("agent"))):
    conn = get_connection()
    try:
        rows = conn.execute("""
            SELECT o.id AS orderId, l.crop, l.village,
                   CASE WHEN o.status IN ('DELIVERED', 'GRADED', 'PAYMENT_RELEASED')
                        THEN 'DELIVERED' ELSE 'PENDING' END AS status
            FROM orders o JOIN lots l ON l.id = o.lot_id
            WHERE o.agent_id = ? ORDER BY status DESC, o.id DESC
        """, (agent["id"],)).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


@app.get("/orders")
def list_orders(buyer=Depends(require_role("buyer"))):
    conn = get_connection()
    try:
        rows = conn.execute("""
            SELECT o.id AS orderId, o.status, l.crop, l.village
            FROM orders o JOIN lots l ON l.id = o.lot_id
            WHERE o.owner_id = ? ORDER BY o.id DESC
        """, (buyer["id"],)).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


# Order mutations and individual order details are handled by orders.py.
# try/finally makes sure the database connection is closed even when
# orders.py raises an error (404, 409, ...).
@app.post("/orders")
def place_order(body: OrderBody, buyer=Depends(require_role("buyer"))):
    conn = get_connection()
    try:
        return orders.create_order(conn, body.lotId, buyer["id"], body.agentId, body.expectedUnitPrice)
    finally:
        conn.close()


@app.post("/orders/{order_id}/confirm")
def confirm_delivery(order_id: int, body: OtpBody, agent=Depends(require_role("agent"))):
    conn = get_connection()
    try:
        return orders.confirm_delivery(conn, order_id, body.otp, agent["id"])
    finally:
        conn.close()


@app.get("/orders/{order_id}")
def get_order(order_id: int, buyer=Depends(require_role("buyer"))):
    conn = get_connection()
    try:
        return orders.get_order(conn, order_id, buyer["id"])
    finally:
        conn.close()
if __name__ == "__main__":
    uvicorn.run("main:app", host=os.getenv("KISANPOOL_HOST", "127.0.0.1"), port=8000, reload=True)
