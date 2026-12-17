import assert from "node:assert/strict";
import test from "node:test";
import { isAdmin, tokenRoles } from "./roles.ts";

function token(payload: object): string {
  return `header.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.signature`;
}

test("only an admin opens the desk", () => {
  const admin = tokenRoles(token({ realm_access: { roles: ["ADMIN"] } }));
  const seller = tokenRoles(token({ realm_access: { roles: ["SELLER"] } }));
  const customer = tokenRoles(token({ realm_access: { roles: ["CUSTOMER"] } }));
  assert.equal(isAdmin(admin), true);
  assert.equal(isAdmin(seller), false);
  assert.equal(isAdmin(customer), false);
  assert.deepEqual(tokenRoles("not-a-token"), []);
});
