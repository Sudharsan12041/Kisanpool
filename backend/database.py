import os
import sqlite3

# Store the database file next to this code, so it's the same file
# no matter which folder you start the server from
DB_FILE = os.path.join(os.path.dirname(__file__), "kisanpool.db")


def get_connection():
    conn = sqlite3.connect(os.getenv("KISANPOOL_DB", DB_FILE))
    conn.execute("PRAGMA foreign_keys = ON")
    conn.row_factory = sqlite3.Row  # lets us read columns by name: row["crop"]
    return conn


ACCOUNT_SCHEMA = """
CREATE TABLE IF NOT EXISTS accounts (
        id INTEGER PRIMARY KEY,
        username TEXT NOT NULL UNIQUE COLLATE NOCASE,
        role TEXT NOT NULL CHECK(role IN ('buyer','agent','farmer')),
        salt BLOB NOT NULL,
        password_hash BLOB NOT NULL
    );
"""


def create_tables():
    conn = get_connection()
    conn.executescript("""
    CREATE TABLE IF NOT EXISTS farmers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        village TEXT NOT NULL,
        lat REAL,
        lng REAL
    );

    CREATE TABLE IF NOT EXISTS lots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        crop TEXT NOT NULL,
        village TEXT NOT NULL,
        center_lat REAL,
        center_lng REAL,
        harvest_date TEXT NOT NULL,
        threshold_kg INTEGER NOT NULL DEFAULT 2000,
        status TEXT NOT NULL DEFAULT 'OPEN'
    );

    CREATE TABLE IF NOT EXISTS listings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        farmer_id INTEGER NOT NULL REFERENCES farmers(id),
        lot_id INTEGER REFERENCES lots(id),
        crop TEXT NOT NULL,
        quantity_kg INTEGER NOT NULL,
        harvest_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS buyers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        lot_id INTEGER NOT NULL REFERENCES lots(id),
        buyer_id INTEGER REFERENCES buyers(id),
        status TEXT NOT NULL DEFAULT 'ORDER_PLACED',
        otp TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (
        digest BLOB PRIMARY KEY,
        account_id INTEGER NOT NULL REFERENCES accounts(id),
        expires INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_order_per_lot ON orders(lot_id);
    """)
    # SQLite requires a table rebuild to extend the account role constraint.
    conn.execute("PRAGMA foreign_keys = OFF")
    conn.execute("BEGIN IMMEDIATE")
    schema = conn.execute("SELECT sql FROM sqlite_master WHERE name='accounts'").fetchone()
    if schema and "'farmer'" not in schema["sql"]:
        conn.execute(ACCOUNT_SCHEMA.replace("IF NOT EXISTS accounts", "accounts_new"))
        conn.execute("INSERT INTO accounts_new SELECT id, username, role, salt, password_hash FROM accounts")
        conn.execute("DROP TABLE accounts")
        conn.execute("ALTER TABLE accounts_new RENAME TO accounts")
    else:
        conn.execute(ACCOUNT_SCHEMA)
    if "account_id" not in {r["name"] for r in conn.execute("PRAGMA table_info(farmers)")}:
        conn.execute("ALTER TABLE farmers ADD COLUMN account_id INTEGER REFERENCES accounts(id)")
    conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS farmer_account ON farmers(account_id)")
    if "village" not in {r["name"] for r in conn.execute("PRAGMA table_info(listings)")}:
        conn.execute("ALTER TABLE listings ADD COLUMN village TEXT")

    columns = {row["name"] for row in conn.execute("PRAGMA table_info(orders)")}
    for name, definition in (
        ("owner_id", "INTEGER REFERENCES accounts(id)"),
        ("agent_id", "INTEGER REFERENCES accounts(id)"),
        ("attempts", "INTEGER NOT NULL DEFAULT 0"),
        ("unit_price", "INTEGER"),
        ("quantity_kg", "INTEGER"),
        ("retry_at", "INTEGER NOT NULL DEFAULT 0"),
    ):
        if name not in columns:
            conn.execute(f"ALTER TABLE orders ADD COLUMN {name} {definition}")
    if conn.execute("PRAGMA foreign_key_check").fetchone():
        raise RuntimeError("Database migration found an invalid reference")
    conn.commit()
    conn.close()