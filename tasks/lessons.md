# Lessons Learned

- **Safari Form POST & `Referrer-Policy: no-referrer`**: WebKit/Safari serializes `Origin: null` on `<form method="post">` submissions when the login page was served with `Referrer-Policy: no-referrer`. Use `Referrer-Policy: same-origin` on authenticated/login pages (which still sends zero referrer cross-origin) and accept `Sec-Fetch-Site: same-origin` when `Origin` is `"null"` or omitted during CSRF checks.
