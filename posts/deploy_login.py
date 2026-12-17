"""Provision or rotate the single-owner login during a production deployment."""
import base64
import getpass
import hmac
import json
import os
import secrets
import subprocess
import tempfile

email = input("관리자 이메일: ").strip().lower()
password = getpass.getpass("관리자 비밀번호: ")
if not email or not password:
    raise SystemExit("빈 계정 정보")
key = secrets.token_hex(32)
payload = json.dumps([email, password], ensure_ascii=False, separators=(',', ':')).encode()
mac = base64.b64encode(hmac.digest(key.encode(), payload, 'sha256')).decode()
del password, payload
subprocess.run(['node','posts/config.cjs','--production'],check=True)
with tempfile.NamedTemporaryFile(mode='w', suffix='.json') as f:
    json.dump(dict(OWNER_EMAIL=email, AUTH_KEY=key, PASSWORD_MAC=mac), f)
    f.flush()
    subprocess.run([os.environ.get('WRANGLER','wrangler'), 'deploy','-c','wrangler.production.json','--secrets-file',f.name],check=True)
