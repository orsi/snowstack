# Debug seed data

> Development and testing only. Never use these credentials in a real deployment.

Run `npm run db:seed` to reset and reseed the local database with this deterministic data.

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

| ID               | Name          | Email                       | Password         | Token version |
| ---------------- | ------------- | --------------------------- | ---------------- | ------------: |
| `debug-user-001` | Debug User 01 | `jonathon.orsi+debug_01@gmail.com` | `Debug-Pass-01!` |             0 |
| `debug-user-002` | Debug User 02 | `jonathon.orsi+debug_02@gmail.com` | `Debug-Pass-02!` |             0 |
| `debug-user-003` | Debug User 03 | `jonathon.orsi+debug_03@gmail.com` | `Debug-Pass-03!` |             0 |
| `debug-user-004` | Debug User 04 | `jonathon.orsi+debug_04@gmail.com` | `Debug-Pass-04!` |             0 |
| `debug-user-005` | Debug User 05 | `jonathon.orsi+debug_05@gmail.com` | `Debug-Pass-05!` |             0 |
| `debug-user-006` | Debug User 06 | `jonathon.orsi+debug_06@gmail.com` | `Debug-Pass-06!` |             0 |
| `debug-user-007` | Debug User 07 | `jonathon.orsi+debug_07@gmail.com` | `Debug-Pass-07!` |             2 |
| `debug-user-008` | Debug User 08 | `jonathon.orsi+debug_08@gmail.com` | `Debug-Pass-08!` |             0 |
| `debug-user-009` | Debug User 09 | `jonathon.orsi+debug_09@gmail.com` | `Debug-Pass-09!` |             0 |
| `debug-user-010` | Debug User 10 | `jonathon.orsi+debug_10@gmail.com` | `Debug-Pass-10!` |             0 |
| `debug-user-011` | Debug User 11 | `jonathon.orsi+debug_11@gmail.com` | `Debug-Pass-11!` |             0 |
| `debug-user-012` | Debug User 12 | `jonathon.orsi+debug_12@gmail.com` | `Debug-Pass-12!` |             0 |
| `debug-user-013` | Debug User 13 | `jonathon.orsi+debug_13@gmail.com` | `Debug-Pass-13!` |             0 |
| `debug-user-014` | Debug User 14 | `jonathon.orsi+debug_14@gmail.com` | `Debug-Pass-14!` |             2 |
| `debug-user-015` | Debug User 15 | `jonathon.orsi+debug_15@gmail.com` | `Debug-Pass-15!` |             0 |
| `debug-user-016` | Debug User 16 | `jonathon.orsi+debug_16@gmail.com` | `Debug-Pass-16!` |             0 |
| `debug-user-017` | Debug User 17 | `jonathon.orsi+debug_17@gmail.com` | `Debug-Pass-17!` |             0 |
| `debug-user-018` | Debug User 18 | `jonathon.orsi+debug_18@gmail.com` | `Debug-Pass-18!` |             0 |
| `debug-user-019` | Debug User 19 | `jonathon.orsi+debug_19@gmail.com` | `Debug-Pass-19!` |             0 |
| `debug-user-020` | Debug User 20 | `jonathon.orsi+debug_20@gmail.com` | `Debug-Pass-20!` |             0 |
| `debug-user-021` | Debug User 21 | `jonathon.orsi+debug_21@gmail.com` | `Debug-Pass-21!` |             2 |
| `debug-user-022` | Debug User 22 | `jonathon.orsi+debug_22@gmail.com` | `Debug-Pass-22!` |             0 |
| `debug-user-023` | Debug User 23 | `jonathon.orsi+debug_23@gmail.com` | `Debug-Pass-23!` |             0 |
| `debug-user-024` | Debug User 24 | `jonathon.orsi+debug_24@gmail.com` | `Debug-Pass-24!` |             0 |
| `debug-user-025` | Debug User 25 | `jonathon.orsi+debug_25@gmail.com` | `Debug-Pass-25!` |             0 |

## Password reset tokens

The seeder stores only the SHA-256 hash. The raw values below pass the reset form when the row is still valid; rows marked as used/expired in the seeder will be rejected.

| `jonathon.orsi+debug_01@gmail.com` | `debug-reset-token-001-jonathon.orsi+debug_01@gmail.com` |
| `jonathon.orsi+debug_02@gmail.com` | `debug-reset-token-002-jonathon.orsi+debug_02@gmail.com` |
| `jonathon.orsi+debug_03@gmail.com` | `debug-reset-token-003-jonathon.orsi+debug_03@gmail.com` |
| `jonathon.orsi+debug_04@gmail.com` | `debug-reset-token-004-jonathon.orsi+debug_04@gmail.com` |
| `jonathon.orsi+debug_05@gmail.com` | `debug-reset-token-005-jonathon.orsi+debug_05@gmail.com` |
| `jonathon.orsi+debug_06@gmail.com` | `debug-reset-token-006-jonathon.orsi+debug_06@gmail.com` |
| `jonathon.orsi+debug_07@gmail.com` | `debug-reset-token-007-jonathon.orsi+debug_07@gmail.com` |
| `jonathon.orsi+debug_08@gmail.com` | `debug-reset-token-008-jonathon.orsi+debug_08@gmail.com` |
| `jonathon.orsi+debug_09@gmail.com` | `debug-reset-token-009-jonathon.orsi+debug_09@gmail.com` |
| `jonathon.orsi+debug_10@gmail.com` | `debug-reset-token-010-jonathon.orsi+debug_10@gmail.com` |
| `jonathon.orsi+debug_11@gmail.com` | `debug-reset-token-011-jonathon.orsi+debug_11@gmail.com` |
| `jonathon.orsi+debug_12@gmail.com` | `debug-reset-token-012-jonathon.orsi+debug_12@gmail.com` |
| `jonathon.orsi+debug_13@gmail.com` | `debug-reset-token-013-jonathon.orsi+debug_13@gmail.com` |
| `jonathon.orsi+debug_14@gmail.com` | `debug-reset-token-014-jonathon.orsi+debug_14@gmail.com` |
| `jonathon.orsi+debug_15@gmail.com` | `debug-reset-token-015-jonathon.orsi+debug_15@gmail.com` |
| `jonathon.orsi+debug_16@gmail.com` | `debug-reset-token-016-jonathon.orsi+debug_16@gmail.com` |
| `jonathon.orsi+debug_17@gmail.com` | `debug-reset-token-017-jonathon.orsi+debug_17@gmail.com` |
| `jonathon.orsi+debug_18@gmail.com` | `debug-reset-token-018-jonathon.orsi+debug_18@gmail.com` |
| `jonathon.orsi+debug_19@gmail.com` | `debug-reset-token-019-jonathon.orsi+debug_19@gmail.com` |
| `jonathon.orsi+debug_20@gmail.com` | `debug-reset-token-020-jonathon.orsi+debug_20@gmail.com` |
| `jonathon.orsi+debug_21@gmail.com` | `debug-reset-token-021-jonathon.orsi+debug_21@gmail.com` |
| `jonathon.orsi+debug_22@gmail.com` | `debug-reset-token-022-jonathon.orsi+debug_22@gmail.com` |
| `jonathon.orsi+debug_23@gmail.com` | `debug-reset-token-023-jonathon.orsi+debug_23@gmail.com` |
| `jonathon.orsi+debug_24@gmail.com` | `debug-reset-token-024-jonathon.orsi+debug_24@gmail.com` |
| `jonathon.orsi+debug_25@gmail.com` | `debug-reset-token-025-jonathon.orsi+debug_25@gmail.com` |

Reset-token state rotation by index:

- index 5, 10, 15, 20, 25: already used (`used_at` set)
- index 2, 7, 12, 17, 22: expired
- all others: unexpired and unconsumed (usable in `/password-reset/:token`)

## Other deterministic test IDs

Refresh and access revocation entries are deterministic and can be inspected in SQLite when debugging those branches:

| Email                                 | Refresh token hash input                                            | Access JTI             |
| ------------------------------------- | ------------------------------------------------------------------ | ---------------------- |
| `jonathon.orsi+debug_01@gmail.com` | `debug-refresh-token-001-jonathon.orsi+debug_01@gmail.com` | `debug-access-jti-001` |
| `jonathon.orsi+debug_02@gmail.com` | `debug-refresh-token-002-jonathon.orsi+debug_02@gmail.com` | `debug-access-jti-002` |
| `jonathon.orsi+debug_03@gmail.com` | `debug-refresh-token-003-jonathon.orsi+debug_03@gmail.com` | `debug-access-jti-003` |
| `jonathon.orsi+debug_04@gmail.com` | `debug-refresh-token-004-jonathon.orsi+debug_04@gmail.com` | `debug-access-jti-004` |
| `jonathon.orsi+debug_05@gmail.com` | `debug-refresh-token-005-jonathon.orsi+debug_05@gmail.com` | `debug-access-jti-005` |
| `jonathon.orsi+debug_06@gmail.com` | `debug-refresh-token-006-jonathon.orsi+debug_06@gmail.com` | `debug-access-jti-006` |
| `jonathon.orsi+debug_07@gmail.com` | `debug-refresh-token-007-jonathon.orsi+debug_07@gmail.com` | `debug-access-jti-007` |
| `jonathon.orsi+debug_08@gmail.com` | `debug-refresh-token-008-jonathon.orsi+debug_08@gmail.com` | `debug-access-jti-008` |
| `jonathon.orsi+debug_09@gmail.com` | `debug-refresh-token-009-jonathon.orsi+debug_09@gmail.com` | `debug-access-jti-009` |
| `jonathon.orsi+debug_10@gmail.com` | `debug-refresh-token-010-jonathon.orsi+debug_10@gmail.com` | `debug-access-jti-010` |
| `jonathon.orsi+debug_11@gmail.com` | `debug-refresh-token-011-jonathon.orsi+debug_11@gmail.com` | `debug-access-jti-011` |
| `jonathon.orsi+debug_12@gmail.com` | `debug-refresh-token-012-jonathon.orsi+debug_12@gmail.com` | `debug-access-jti-012` |
| `jonathon.orsi+debug_13@gmail.com` | `debug-refresh-token-013-jonathon.orsi+debug_13@gmail.com` | `debug-access-jti-013` |
| `jonathon.orsi+debug_14@gmail.com` | `debug-refresh-token-014-jonathon.orsi+debug_14@gmail.com` | `debug-access-jti-014` |
| `jonathon.orsi+debug_15@gmail.com` | `debug-refresh-token-015-jonathon.orsi+debug_15@gmail.com` | `debug-access-jti-015` |
| `jonathon.orsi+debug_16@gmail.com` | `debug-refresh-token-016-jonathon.orsi+debug_16@gmail.com` | `debug-access-jti-016` |
| `jonathon.orsi+debug_17@gmail.com` | `debug-refresh-token-017-jonathon.orsi+debug_17@gmail.com` | `debug-access-jti-017` |
| `jonathon.orsi+debug_18@gmail.com` | `debug-refresh-token-018-jonathon.orsi+debug_18@gmail.com` | `debug-access-jti-018` |
| `jonathon.orsi+debug_19@gmail.com` | `debug-refresh-token-019-jonathon.orsi+debug_19@gmail.com` | `debug-access-jti-019` |
| `jonathon.orsi+debug_20@gmail.com` | `debug-refresh-token-020-jonathon.orsi+debug_20@gmail.com` | `debug-access-jti-020` |
| `jonathon.orsi+debug_21@gmail.com` | `debug-refresh-token-021-jonathon.orsi+debug_21@gmail.com` | `debug-access-jti-021` |
| `jonathon.orsi+debug_22@gmail.com` | `debug-refresh-token-022-jonathon.orsi+debug_22@gmail.com` | `debug-access-jti-022` |
| `jonathon.orsi+debug_23@gmail.com` | `debug-refresh-token-023-jonathon.orsi+debug_23@gmail.com` | `debug-access-jti-023` |
| `jonathon.orsi+debug_24@gmail.com` | `debug-refresh-token-024-jonathon.orsi+debug_24@gmail.com` | `debug-access-jti-024` |
| `jonathon.orsi+debug_25@gmail.com` | `debug-refresh-token-025-jonathon.orsi+debug_25@gmail.com` | `debug-access-jti-025` |
