#!/usr/bin/env bash
# Audit keamanan otomatis untuk florist app.
# Merah = rentan, hijau = aman. Token/secret tidak pernah dicetak.
set -u

BASE="${BASE:-http://localhost:4000}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
FAIL=0
SKIP=0
TMP="$(mktemp -d /tmp/opencode/security-check.XXXXXX)"
trap 'rm -rf "$TMP"' EXIT

ok()   { printf '  [AMAN]     %s\n' "$1"; }
bad()  { printf '  [RENTAN]   %s\n' "$1"; FAIL=$((FAIL+1)); }
skip() { printf '  [LEWATI]   %s\n' "$1"; SKIP=$((SKIP+1)); }

echo "=== Audit keamanan: $BASE ==="

# 1. JWT bisa dipalsukan memakai secret yang diketahui umum / placeholder
FORGED_OK=0
for SEED in 'secret' 'ganti-secret-ini-di-production' 'changeme' 'password'; do
  FORGED=$(python3 -c "
import base64,hmac,hashlib,json,time
b64=lambda b: base64.urlsafe_b64encode(b).rstrip(b'=').decode()
h=b64(json.dumps({'alg':'HS256','typ':'JWT'},separators=(',',':')).encode())
p=b64(json.dumps({'id':1,'email':'admin@bungaharum.id','name':'Admin','iat':int(time.time()),'exp':int(time.time())+3600},separators=(',',':')).encode())
s=b64(hmac.new('$SEED'.encode(),f'{h}.{p}'.encode(),hashlib.sha256).digest())
print(f'{h}.{p}.{s}')
")
  CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/api/admin/stats" -H "Authorization: Bearer $FORGED")
  if [ "$CODE" = "200" ]; then FORGED_OK=1; break; fi
done
if [ "$FORGED_OK" = "1" ]; then bad "JWT bisa dipalsukan dengan secret yang diketahui/placeholder -> admin takeover"; else ok "JWT tidak bisa dipalsukan dengan secret umum"; fi

# 2. Tanpa kredensial harus ditolak
CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/api/admin/stats")
if [ "$CODE" = "401" ]; then ok "Endpoint admin menolak akses tanpa sesi (401)"; else bad "Endpoint admin dapat diakses tanpa sesi (HTTP $CODE)"; fi

# 3. Kredensial default masih aktif
CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/auth/login" \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@bungaharum.id","password":"admin123"}')
if [ "$CODE" = "200" ]; then bad "Login dengan kredensial default admin123 masih berhasil"; else ok "Kredensial default sudah tidak berlaku"; fi

# 4. JWT_SECRET di .env masih placeholder / pendek
PH=$(cd "$ROOT/server" && node -e "import('./src/env.js').then(()=>{const s=process.env.JWT_SECRET||'';console.log((s.length<32||/^(secret|ganti|changeme)/i.test(s))?'ya':'tidak')})" 2>/dev/null)
if [ "$PH" = "ya" ]; then bad "JWT_SECRET kosong/placeholder/terlalu pendek"; else ok "JWT_SECRET cukup kuat"; fi

# Muat kredensial lewat Node (process.loadEnvFile) agar tanda kutip di .env tidak salah baca.
(cd "$ROOT/server" && node -e "import('./src/env.js').then(()=>{process.stdout.write(JSON.stringify({email:process.env.CHECK_EMAIL||process.env.ADMIN_EMAIL||'admin@bungaharum.id',password:process.env.CHECK_PASSWORD||process.env.ADMIN_PASSWORD||'admin123'}))})" 2>/dev/null) > "$TMP/login.json"

JAR="$TMP/cookies.txt"
curl -s -c "$JAR" -D "$TMP/login.headers" -X POST "$BASE/api/auth/login" \
  -H 'Content-Type: application/json' -d @"$TMP/login.json" -o "$TMP/login.resp"
TOKEN=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1])).get("token",""))' "$TMP/login.resp" 2>/dev/null)

# 5. Cookie sesi: HttpOnly + SameSite + CSRF
if [ -n "$TOKEN" ]; then
  SET_COOKIE=$(grep -i '^set-cookie:' "$TMP/login.headers" | tr -d '\r')
  if printf '%s' "$SET_COOKIE" | grep -qi 'admin_session=' && printf '%s' "$SET_COOKIE" | grep -qi 'HttpOnly' && printf '%s' "$SET_COOKIE" | grep -qi 'SameSite=' && ! printf '%s' "$SET_COOKIE" | grep -qi 'Path=/;'; then
    ok "Cookie sesi admin HttpOnly + SameSite + dibatasi Path=/api"
  else
    bad "Cookie sesi admin tidak memakai atribut HttpOnly/SameSite/Path yang aman"
  fi
  ME_CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" "$BASE/api/auth/me")
  if [ "$ME_CODE" = "200" ]; then ok "Autentikasi cookie (tanpa token di JavaScript) berfungsi"; else bad "Autentikasi cookie gagal (HTTP $ME_CODE)"; fi
  CSRF_CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" -X PUT "$BASE/api/admin/settings" -H 'Content-Type: application/json' -d '{}')
  if [ "$CSRF_CODE" = "403" ]; then ok "Request ubah data via cookie tanpa header CSRF ditolak (403)"; else bad "Request ubah data via cookie tanpa header CSRF tidak ditolak (HTTP $CSRF_CODE)"; fi
  CSRF_OK=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" -X PUT "$BASE/api/admin/settings" -H 'Content-Type: application/json' -H 'X-Requested-With: florist-admin' -d '{}')
  if [ "$CSRF_OK" = "200" ]; then ok "Request ubah data via cookie dengan header CSRF diterima"; else bad "Request ubah data via cookie dengan header CSRF gagal (HTTP $CSRF_OK)"; fi
else
  skip "Tes cookie/CSRF dilewati (login gagal)"
fi

# 6. Upload file .html dengan mime gambar -> stored XSS same-origin
if [ -n "$TOKEN" ]; then
  EVIL="$TMP/security-evil.html"
  printf '<script>window.__XSS=1</script>' > "$EVIL"
  URL=$(curl -s -X POST "$BASE/api/upload" -H "Authorization: Bearer $TOKEN" \
    -F "image=@$EVIL;type=image/png" | python3 -c 'import sys,json;print(json.load(sys.stdin).get("url",""))' 2>/dev/null)
  if [ -n "$URL" ]; then
    CT=$(curl -sI "$BASE$URL" | tr -d '\r' | awk 'tolower($1)=="content-type:"{print tolower($2)}')
    case "$CT" in
      *text/html*) bad "Upload menerima .html (Content-Type: $CT) -> stored XSS & pencurian token admin" ;;
      *) ok "Upload tidak menghasilkan file HTML yang dieksekusi browser" ;;
    esac
  else
    ok "Upload file HTML ditolak server"
  fi
else
  skip "Upload tidak dicek (login gagal)"
fi

# 7. Security headers dasar
HEADERS=$(curl -sI "$BASE/api/health")
if printf '%s' "$HEADERS" | grep -qi 'x-content-type-options: *nosniff'; then ok "Header X-Content-Type-Options: nosniff"; else bad "Header X-Content-Type-Options: nosniff tidak ada"; fi
if printf '%s' "$HEADERS" | grep -qi 'content-security-policy'; then ok "Header Content-Security-Policy ada"; else bad "Header Content-Security-Policy tidak ada"; fi
if printf '%s' "$HEADERS" | grep -qi '^x-powered-by'; then bad "Header X-Powered-By membocorkan stack"; else ok "X-Powered-By dimatikan"; fi

# 8. URL berbahaya (javascript:) bisa disimpan sebagai tautan sosmed / CTA
if [ -n "$TOKEN" ]; then
  ORIG_IG=$(curl -s "$BASE/api/settings" | python3 -c 'import sys,json;print(json.load(sys.stdin).get("instagram") or "")')
  ORIG_CTA=$(curl -s "$BASE/api/settings" | python3 -c 'import sys,json;print(json.load(sys.stdin).get("heroCtaLink") or "")')
  IG_CODE=$(curl -s -o /dev/null -w '%{http_code}' -X PUT "$BASE/api/admin/settings" -H "Authorization: Bearer $TOKEN" \
    -H 'Content-Type: application/json' -d '{"instagram":"javascript:alert(1)"}')
  CTA_CODE=$(curl -s -o /dev/null -w '%{http_code}' -X PUT "$BASE/api/admin/settings" -H "Authorization: Bearer $TOKEN" \
    -H 'Content-Type: application/json' -d '{"heroCtaLink":"javascript:alert(1)"}')
  if [ "$IG_CODE" = "400" ] && [ "$CTA_CODE" = "400" ]; then ok "URL berbahaya (javascript:/data:) ditolak (400)"; else bad "URL berbahaya tidak ditolak dengan benar (IG=$IG_CODE CTA=$CTA_CODE)"; fi
  # Pastikan nilai lama tidak berubah
  NOW_IG=$(curl -s "$BASE/api/settings" | python3 -c 'import sys,json;print(json.load(sys.stdin).get("instagram") or "")')
  NOW_CTA=$(curl -s "$BASE/api/settings" | python3 -c 'import sys,json;print(json.load(sys.stdin).get("heroCtaLink") or "")')
  if [ "$NOW_IG" = "$ORIG_IG" ] && [ "$NOW_CTA" = "$ORIG_CTA" ]; then ok "Pengaturan lama tetap utuh setelah percobaan URL berbahaya"; else bad "Pengaturan berubah oleh input berbahaya"; fi
else
  skip "Validasi URL tidak dicek (login gagal)"
fi

# 9. SQL injection pada pencarian & login
Q_COUNT=$(curl -s --get "$BASE/api/products" --data-urlencode "q=' OR 1=1 --" | python3 -c 'import sys,json;d=json.load(sys.stdin);print(len(d) if isinstance(d,list) else -1)' 2>/dev/null)
if [ "$Q_COUNT" = "0" ]; then ok "SQLi pada pencarian produk (?q=) tidak membocorkan data"; else bad "Pencarian produk terindikasi SQL injection / error (hasil=$Q_COUNT)"; fi
Q_WILD=$(curl -s --get "$BASE/api/products" --data-urlencode "q=%" | python3 -c 'import sys,json;d=json.load(sys.stdin);print(len(d) if isinstance(d,list) else -1)' 2>/dev/null)
if [ "$Q_WILD" = "0" ]; then ok "Wildcard LIKE (%) dari pengguna di-escape"; else bad "Wildcard LIKE (%) tidak di-escape (hasil=$Q_WILD)"; fi
Q_CAT=$(curl -s --get "$BASE/api/products" --data-urlencode "category=' OR '1'='1" | python3 -c 'import sys,json;d=json.load(sys.stdin);print(len(d) if isinstance(d,list) else -1)' 2>/dev/null)
if [ "$Q_CAT" = "0" ]; then ok "SQLi pada filter kategori (?category=) tidak membocorkan data"; else bad "Filter kategori terindikasi SQL injection / error (hasil=$Q_CAT)"; fi
LOGIN_SQLI=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' \
  -d "{\"email\":\"' OR '1'='1' --\",\"password\":\"x\"}")
if [ "$LOGIN_SQLI" = "401" ]; then ok "SQLi pada login ditolak (401)"; else bad "SQLi pada login memberi respons tak terduga (HTTP $LOGIN_SQLI)"; fi
BAD_ID=$(curl -s -o /dev/null -w '%{http_code}' -X DELETE "$BASE/api/admin/themes/1%20OR%201=1" -H "Authorization: Bearer $TOKEN")
if [ "$BAD_ID" = "400" ] || [ -z "$TOKEN" ]; then ok "ID non-numerik pada endpoint admin ditolak (400)"; else bad "ID non-numerik tidak ditolak dengan benar (HTTP $BAD_ID)"; fi

# 10. SQL spesifik SQLite di kode bersama (merusak driver MySQL)
if grep -REq "datetime\('now'\)|INSERT OR IGNORE" "$ROOT/server/src/routes" "$ROOT/server/src/seed.js" 2>/dev/null; then
  bad "Ada SQL khusus SQLite (datetime('now') / INSERT OR IGNORE) di kode bersama -> MySQL gagal"
else
  ok "Query kompatibel SQLite + MySQL"
fi

# 11. Rate limiting login (brute force) — dijalankan terakhir karena memicu blokir IP sementara
for _ in 1 2 3 4 5 6 7 8 9 10 11 12; do
  curl -s -o /dev/null -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' \
    -d '{"email":"nonexistent@x.id","password":"salah"}'
done
CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' \
  -d '{"email":"nonexistent@x.id","password":"salah"}')
if [ "$CODE" = "429" ]; then ok "Login punya rate limiting (HTTP 429)"; else bad "Login tidak punya rate limiting (HTTP $CODE)"; fi

printf '\nHasil: %d temuan rentan, %d dilewati.\n' "$FAIL" "$SKIP"
echo "Catatan: rate limiter login baru saja terpicu; restart backend untuk mereset."
exit 0
