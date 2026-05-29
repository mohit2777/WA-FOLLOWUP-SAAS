const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

test("auth pages use the shared black-card white-background shell", () => {
  const shell = read("src/components/auth/auth-page-shell.tsx");
  const loginCard = read("src/components/auth/portal-login-card.tsx");
  const verifyPage = read("src/app/(auth)/verify-email/page.tsx");
  const invitePage = read("src/app/(auth)/invite/[token]/page.tsx");
  const globals = read("src/app/globals.css");

  assert.match(shell, /auth-wave-shell/);
  assert.match(shell, /auth-wave-left/);
  assert.match(shell, /auth-wave-right/);
  assert.match(globals, /\.auth-card/);
  assert.match(globals, /background: #050505/);
  assert.match(globals, /background: #ffffff/);

  for (const source of [loginCard, verifyPage, invitePage]) {
    assert.match(source, /AuthPageShell/);
    assert.match(source, /auth-card/);
  }

  assert.doesNotMatch(loginCard, /ops-shell/);
});
