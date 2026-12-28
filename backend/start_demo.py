"""Start the disposable hosted college demo with one operator-issued agent."""
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from contextlib import closing

import uvicorn
from accounts import Credentials, create_account
from database import get_connection


if __name__ == "__main__":
    db = Path(os.environ["KISANPOOL_DB"])
    agent = Credentials(username="delivery_agent", role="agent",
                        password=os.environ["KISANPOOL_DEMO_AGENT_PASSWORD"])
    if not db.exists():
        with TemporaryDirectory(dir=db.parent) as directory:
            staged = Path(directory) / "kisanpool-demo.db"
            subprocess.run([sys.executable, "seed_demo.py"], check=True,
                           env={**os.environ, "KISANPOOL_DB": str(staged)})
            os.environ["KISANPOOL_DB"] = str(staged)
            with closing(get_connection()) as conn:
                create_account(conn, agent)
            staged.replace(db)
            os.environ["KISANPOOL_DB"] = str(db)
    uvicorn.run("hosted:app", host="0.0.0.0", port=int(os.getenv("PORT", "8000")))
