# Lessons Learned

- 필터 이름과 본문 앵커가 같은 경우 해시를 직접 바꾸면 필터 적용 전 위치로 이동한다. 주소만 갱신하고 목록을 그린 뒤, 실제 첫 항목과 필터가 보이는지 모바일에서 확인한다.

- **Safari Form POST & `Referrer-Policy: no-referrer`**: WebKit/Safari serializes `Origin: null` on `<form method="post">` submissions when the login page was served with `Referrer-Policy: no-referrer`. Use `Referrer-Policy: same-origin` on authenticated/login pages (which still sends zero referrer cross-origin) and accept `Sec-Fetch-Site: same-origin` when `Origin` is `"null"` or omitted during CSRF checks.
