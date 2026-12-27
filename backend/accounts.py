import getpass
import hashlib
import os
import secrets
import sqlite3
import sys
import time
from contextlib import closing
from typing import Literal

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field

from database import create_tables, get_connection

router = APIRouter()
COOKIE = "kisanpool_session"
SESSION_SECONDS = 8 * 3600


class Credentials(BaseModel):
    username: str = Field(pattern=r"^[a-zA-Z0-9_.-]{3,40}$")
    password: str = Field(min_length=12, max_length=128)
    role: Literal["buyer", "agent", "farmer"]


def password_hash(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, n=2**15, r=8, p=3, maxmem=64*1024*1024)


def create_account(conn, credentials):
    salt = secrets.token_bytes(16)
    try:
        with conn:
            return conn.execute(
                "INSERT INTO accounts(username, role, salt, password_hash) VALUES (?, ?, ?, ?)",
                (credentials.username, credentials.role, salt, password_hash(credentials.password, salt)),
            ).lastrowid
    except sqlite3.IntegrityError:
        raise HTTPException(409, "Username already in use")


def digest(token):
    return hashlib.sha256(token.encode()).digest()


def current_account(kisanpool_session: str = Cookie(default="")):
    with closing(get_connection()) as conn:
        row = conn.execute("""
            SELECT a.id, a.role, a.username FROM accounts a JOIN sessions s ON s.account_id=a.id
            WHERE s.digest=? AND s.expires>?
        """, (digest(kisanpool_session), int(time.time()))).fetchone()
    return dict(row) if row else None


def require_role(role):
    def check(account=Depends(current_account)):
        if not account:
            raise HTTPException(401, "Please sign in.")
        if account["role"] != role:
            raise HTTPException(403, f"A {role} account is required.")
        return account
    return check


def start_session(conn, account_id, request, response):
    token = secrets.token_urlsafe(32)
    with conn:
        conn.execute("DELETE FROM sessions WHERE digest=? OR expires<=?",
                     (digest(request.cookies.get(COOKIE, "")), int(time.time())))
        conn.execute("INSERT INTO sessions VALUES (?, ?, ?)",
                     (digest(token), account_id, int(time.time()) + SESSION_SECONDS))
    response.set_cookie(COOKIE, token, httponly=True, samesite="strict",
                        secure=request.url.scheme == "https" or os.getenv("KISANPOOL_SECURE_COOKIE") == "1",
                        max_age=SESSION_SECONDS)
    return dict(conn.execute("SELECT id, role, username FROM accounts WHERE id=?", (account_id,)).fetchone())


@router.get("/session")
def session(account=Depends(current_account)):
    return account


@router.post("/auth/register")
def register(body: Credentials, request: Request, response: Response):
    if body.role == "agent":
        raise HTTPException(403, "Agent accounts are issued by the operator.")
    with closing(get_connection()) as conn:
        return start_session(conn, create_account(conn, body), request, response)


@router.post("/auth/login")
def login(body: Credentials, request: Request, response: Response):
    with closing(get_connection()) as conn:
        row = conn.execute("SELECT * FROM accounts WHERE username=? AND role=?",
                           (body.username, body.role)).fetchone()
        candidate = password_hash(body.password, row["salt"] if row else bytes(16))
        if not row or not secrets.compare_digest(candidate, row["password_hash"]):
            raise HTTPException(401, "Incorrect username or password.")
        return start_session(conn, row["id"], request, response)


@router.post("/auth/logout")
def logout(response: Response, kisanpool_session: str = Cookie(default="")):
    with closing(get_connection()) as conn, conn:
        conn.execute("DELETE FROM sessions WHERE digest=?", (digest(kisanpool_session),))
    response.delete_cookie(COOKIE)
    return {"signedOut": True}


@router.get("/agents")
def agents(account=Depends(require_role("buyer"))):
    with closing(get_connection()) as conn:
        return [dict(row) for row in conn.execute("SELECT id, username FROM accounts WHERE role='agent' ORDER BY username")]


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python accounts.py AGENT_USERNAME")
    credentials = Credentials(username=sys.argv[1], role="agent", password=getpass.getpass("New agent password (12+ characters): "))
    create_tables()
    with closing(get_connection()) as conn:
        create_account(conn, credentials)
    print("Delivery agent account created.")
