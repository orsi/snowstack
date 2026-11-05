# Debug seed data

> Development and testing only. Never use these credentials in a real deployment.

Run `npm run db:seed` to replace the local auth database with this deterministic data. Run `npm run db:empty` to clear it.

`DEBUG_SEED.md` is safe to commit because every value is intentionally fake. Do not add real passwords, emails, or tokens here.

## Layout

The seeder clears and inserts 25 rows into each table:

| Table                      | Rows | Notes                                                                 |
| -------------------------- | ---: | --------------------------------------------------------------------- |
| `users`                    |   25 | Listed below                                                          |
| `refresh_tokens`           |   25 | Deterministic token hashes; mixed active, revoked, and expired states |
| `access_token_revocations` |   25 | Mix of expired and active JTIs                                        |
| `password_reset_tokens`    |   25 | Mix of usable, used, and expired tokens                               |

Users marked with token version `2` exercise the password-reset/session-invalidation path without needing to rotate credentials first.

## Users and passwords

| ID               | Name          | Email                  | Password         | Token version |
| ---------------- | ------------- | ---------------------- | ---------------- | ------------: |
| `debug-user-001` | Debug User 01 | `debug01@example.test` | `Debug-Pass-01!` |             0 |
| `debug-user-002` | Debug User 02 | `debug02@example.test` | `Debug-Pass-02!` |             0 |
| `debug-user-003` | Debug User 03 | `debug03@example.test` | `Debug-Pass-03!` |             0 |
| `debug-user-004` | Debug User 04 | `debug04@example.test` | `Debug-Pass-04!` |             0 |
| `debug-user-005` | Debug User 05 | `debug05@example.test` | `Debug-Pass-05!` |             0 |
| `debug-user-006` | Debug User 06 | `debug06@example.test` | `Debug-Pass-06!` |             0 |
| `debug-user-007` | Debug User 07 | `debug07@example.test` | `Debug-Pass-07!` |             2 |
| `debug-user-008` | Debug User 08 | `debug08@example.test` | `Debug-Pass-08!` |             0 |
| `debug-user-009` | Debug User 09 | `debug09@example.test` | `Debug-Pass-09!` |             0 |
| `debug-user-010` | Debug User 10 | `debug10@example.test` | `Debug-Pass-10!` |             0 |
| `debug-user-011` | Debug User 11 | `debug11@example.test` | `Debug-Pass-11!` |             0 |
| `debug-user-012` | Debug User 12 | `debug12@example.test` | `Debug-Pass-12!` |             0 |
| `debug-user-013` | Debug User 13 | `debug13@example.test` | `Debug-Pass-13!` |             0 |
| `debug-user-014` | Debug User 14 | `debug14@example.test` | `Debug-Pass-14!` |             2 |
| `debug-user-015` | Debug User 15 | `debug15@example.test` | `Debug-Pass-15!` |             0 |
| `debug-user-016` | Debug User 16 | `debug16@example.test` | `Debug-Pass-16!` |             0 |
| `debug-user-017` | Debug User 17 | `debug17@example.test` | `Debug-Pass-17!` |             0 |
| `debug-user-018` | Debug User 18 | `debug18@example.test` | `Debug-Pass-18!` |             0 |
| `debug-user-019` | Debug User 19 | `debug19@example.test` | `Debug-Pass-19!` |             0 |
| `debug-user-020` | Debug User 20 | `debug20@example.test` | `Debug-Pass-20!` |             0 |
| `debug-user-021` | Debug User 21 | `debug21@example.test` | `Debug-Pass-21!` |             2 |
| `debug-user-022` | Debug User 22 | `debug22@example.test` | `Debug-Pass-22!` |             0 |
| `debug-user-023` | Debug User 23 | `debug23@example.test` | `Debug-Pass-23!` |             0 |
| `debug-user-024` | Debug User 24 | `debug24@example.test` | `Debug-Pass-24!` |             0 |
| `debug-user-025` | Debug User 25 | `debug25@example.test` | `Debug-Pass-25!` |             0 |

## Password reset tokens

The seeder stores only the SHA-256 hash. The raw values below pass the reset form when the row is still valid; rows marked as used/expired in the seeder will be rejected.

| Email                  | Raw token (debug only)                       |
| ---------------------- | -------------------------------------------- |
| `debug01@example.test` | `debug-reset-token-001-debug01@example.test` |
| `debug02@example.test` | `debug-reset-token-002-debug02@example.test` |
| `debug03@example.test` | `debug-reset-token-003-debug03@example.test` |
| `debug04@example.test` | `debug-reset-token-004-debug04@example.test` |
| `debug05@example.test` | `debug-reset-token-005-debug05@example.test` |
| `debug06@example.test` | `debug-reset-token-006-debug06@example.test` |
| `debug07@example.test` | `debug-reset-token-007-debug07@example.test` |
| `debug08@example.test` | `debug-reset-token-008-debug08@example.test` |
| `debug09@example.test` | `debug-reset-token-009-debug09@example.test` |
| `debug10@example.test` | `debug-reset-token-010-debug10@example.test` |
| `debug11@example.test` | `debug-reset-token-011-debug11@example.test` |
| `debug12@example.test` | `debug-reset-token-012-debug12@example.test` |
| `debug13@example.test` | `debug-reset-token-013-debug13@example.test` |
| `debug14@example.test` | `debug-reset-token-014-debug14@example.test` |
| `debug15@example.test` | `debug-reset-token-015-debug15@example.test` |
| `debug16@example.test` | `debug-reset-token-016-debug16@example.test` |
| `debug17@example.test` | `debug-reset-token-017-debug17@example.test` |
| `debug18@example.test` | `debug-reset-token-018-debug18@example.test` |
| `debug19@example.test` | `debug-reset-token-019-debug19@example.test` |
| `debug20@example.test` | `debug-reset-token-020-debug20@example.test` |
| `debug21@example.test` | `debug-reset-token-021-debug21@example.test` |
| `debug22@example.test` | `debug-reset-token-022-debug22@example.test` |
| `debug23@example.test` | `debug-reset-token-023-debug23@example.test` |
| `debug24@example.test` | `debug-reset-token-024-debug24@example.test` |
| `debug25@example.test` | `debug-reset-token-025-debug25@example.test` |

Reset-token state rotation by index:

- index 5, 10, 15, 20, 25: already used (`used_at` set)
- index 2, 7, 12, 17, 22: expired
- all others: unexpired and unconsumed (usable in `/password-reset/:token`)

## Other deterministic test IDs

Refresh and access revocation entries are deterministic and can be inspected in SQLite when debugging those branches:

| Email                  | Refresh token hash input                       | Access JTI             |
| ---------------------- | ---------------------------------------------- | ---------------------- |
| `debug01@example.test` | `debug-refresh-token-001-debug01@example.test` | `debug-access-jti-001` |
| `debug02@example.test` | `debug-refresh-token-002-debug02@example.test` | `debug-access-jti-002` |
| `debug03@example.test` | `debug-refresh-token-003-debug03@example.test` | `debug-access-jti-003` |
| `debug04@example.test` | `debug-refresh-token-004-debug04@example.test` | `debug-access-jti-004` |
| `debug05@example.test` | `debug-refresh-token-005-debug05@example.test` | `debug-access-jti-005` |
| `debug06@example.test` | `debug-refresh-token-006-debug06@example.test` | `debug-access-jti-006` |
| `debug07@example.test` | `debug-refresh-token-007-debug07@example.test` | `debug-access-jti-007` |
| `debug08@example.test` | `debug-refresh-token-008-debug08@example.test` | `debug-access-jti-008` |
| `debug09@example.test` | `debug-refresh-token-009-debug09@example.test` | `debug-access-jti-009` |
| `debug10@example.test` | `debug-refresh-token-010-debug10@example.test` | `debug-access-jti-010` |
| `debug11@example.test` | `debug-refresh-token-011-debug11@example.test` | `debug-access-jti-011` |
| `debug12@example.test` | `debug-refresh-token-012-debug12@example.test` | `debug-access-jti-012` |
| `debug13@example.test` | `debug-refresh-token-013-debug13@example.test` | `debug-access-jti-013` |
| `debug14@example.test` | `debug-refresh-token-014-debug14@example.test` | `debug-access-jti-014` |
| `debug15@example.test` | `debug-refresh-token-015-debug15@example.test` | `debug-access-jti-015` |
| `debug16@example.test` | `debug-refresh-token-016-debug16@example.test` | `debug-access-jti-016` |
| `debug17@example.test` | `debug-refresh-token-017-debug17@example.test` | `debug-access-jti-017` |
| `debug18@example.test` | `debug-refresh-token-018-debug18@example.test` | `debug-access-jti-018` |
| `debug19@example.test` | `debug-refresh-token-019-debug19@example.test` | `debug-access-jti-019` |
| `debug20@example.test` | `debug-refresh-token-020-debug20@example.test` | `debug-access-jti-020` |
| `debug21@example.test` | `debug-refresh-token-021-debug21@example.test` | `debug-access-jti-021` |
| `debug22@example.test` | `debug-refresh-token-022-debug22@example.test` | `debug-access-jti-022` |
| `debug23@example.test` | `debug-refresh-token-023-debug23@example.test` | `debug-access-jti-023` |
| `debug24@example.test` | `debug-refresh-token-024-debug24@example.test` | `debug-access-jti-024` |
| `debug25@example.test` | `debug-refresh-token-025-debug25@example.test` | `debug-access-jti-025` |
