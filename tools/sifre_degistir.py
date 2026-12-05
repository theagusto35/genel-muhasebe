#!/usr/bin/env python3
"""Uygulamanın şifresini değiştirir.

Kullanım (repo klasöründe):
    pip install cryptography
    python tools/sifre_degistir.py

Eski şifreyle data.enc ve pdf.enc dosyalarını çözer, yeni şifreyle yeniden
şifreler. Düz metin içerik diske yazılmaz. Ardından değişiklikleri commit edip
gönderin: git add data.enc pdf.enc && git commit -m "Şifre değişti" && git push
Not: Eski şifreyle "hatırla" seçilmiş cihazlarda bir sonraki açılışta yeni şifre sorulur.
"""
import base64, getpass, json, os, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ITER = 600_000

def key_from(pw, salt, it):
    return PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=it).derive(pw.encode("utf-8"))

def dec(key, blob):
    return AESGCM(key).decrypt(base64.b64decode(blob["iv"]), base64.b64decode(blob["ct"]), None)

def enc(key, data):
    iv = os.urandom(12)
    return {"iv": base64.b64encode(iv).decode(), "ct": base64.b64encode(AESGCM(key).encrypt(iv, data, None)).decode()}

def main():
    dpath, ppath = os.path.join(ROOT, "data.enc"), os.path.join(ROOT, "pdf.enc")
    vault = json.load(open(dpath))
    old = getpass.getpass("Mevcut şifre: ")
    try:
        k_old = key_from(old, base64.b64decode(vault["salt"]), vault["iter"])
        data = dec(k_old, vault)
        pdf = dec(k_old, json.load(open(ppath)))
    except Exception:
        sys.exit("Şifre hatalı.")
    new = getpass.getpass("Yeni şifre: ")
    if len(new) < 10:
        sys.exit("Yeni şifre en az 10 karakter olmalı.")
    if new != getpass.getpass("Yeni şifre (tekrar): "):
        sys.exit("Şifreler eşleşmiyor.")
    salt = os.urandom(16)
    k_new = key_from(new, salt, ITER)
    out = {"v": 1, "salt": base64.b64encode(salt).decode(), "iter": ITER}
    out.update(enc(k_new, data))
    json.dump(out, open(dpath, "w"))
    json.dump(enc(k_new, pdf), open(ppath, "w"))
    print("Tamam. data.enc ve pdf.enc yeni şifreyle güncellendi; commit edip gönderin.")

if __name__ == "__main__":
    main()
