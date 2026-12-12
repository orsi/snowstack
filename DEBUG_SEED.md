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

| ID               | Name          | Email                | Password         | Token version |
| ---------------- | ------------- | -------------------- | ---------------- | ------------: |
| `debug-user-001` | Debug User 01 | `user01@example.com` | `Debug-Pass-01!` |             0 |
| `debug-user-002` | Debug User 02 | `user02@example.com` | `Debug-Pass-02!` |             0 |
| `debug-user-003` | Debug User 03 | `user03@example.com` | `Debug-Pass-03!` |             0 |
| `debug-user-004` | Debug User 04 | `user04@example.com` | `Debug-Pass-04!` |             0 |
| `debug-user-005` | Debug User 05 | `user05@example.com` | `Debug-Pass-05!` |             0 |
| `debug-user-006` | Debug User 06 | `user06@example.com` | `Debug-Pass-06!` |             0 |
| `debug-user-007` | Debug User 07 | `user07@example.com` | `Debug-Pass-07!` |             2 |
| `debug-user-008` | Debug User 08 | `user08@example.com` | `Debug-Pass-08!` |             0 |
| `debug-user-009` | Debug User 09 | `user09@example.com` | `Debug-Pass-09!` |             0 |
| `debug-user-010` | Debug User 10 | `user10@example.com` | `Debug-Pass-10!` |             0 |
| `debug-user-011` | Debug User 11 | `user11@example.com` | `Debug-Pass-11!` |             0 |
| `debug-user-012` | Debug User 12 | `user12@example.com` | `Debug-Pass-12!` |             0 |
| `debug-user-013` | Debug User 13 | `user13@example.com` | `Debug-Pass-13!` |             0 |
| `debug-user-014` | Debug User 14 | `user14@example.com` | `Debug-Pass-14!` |             2 |
| `debug-user-015` | Debug User 15 | `user15@example.com` | `Debug-Pass-15!` |             0 |
| `debug-user-016` | Debug User 16 | `user16@example.com` | `Debug-Pass-16!` |             0 |
| `debug-user-017` | Debug User 17 | `user17@example.com` | `Debug-Pass-17!` |             0 |
| `debug-user-018` | Debug User 18 | `user18@example.com` | `Debug-Pass-18!` |             0 |
| `debug-user-019` | Debug User 19 | `user19@example.com` | `Debug-Pass-19!` |             0 |
| `debug-user-020` | Debug User 20 | `user20@example.com` | `Debug-Pass-20!` |             0 |
| `debug-user-021` | Debug User 21 | `user21@example.com` | `Debug-Pass-21!` |             2 |
| `debug-user-022` | Debug User 22 | `user22@example.com` | `Debug-Pass-22!` |             0 |
| `debug-user-023` | Debug User 23 | `user23@example.com` | `Debug-Pass-23!` |             0 |
| `debug-user-024` | Debug User 24 | `user24@example.com` | `Debug-Pass-24!` |             0 |
| `debug-user-025` | Debug User 25 | `user25@example.com` | `Debug-Pass-25!` |             0 |

## Password reset tokens

The seeder stores only the SHA-256 hash. The raw values below pass the reset form when the row is still valid; rows marked as used/expired in the seeder will be rejected.

Reset token values are generated as `debug-reset-token-{index}-{synthetic-email}` for the synthetic `debug-user-{index}@example.com` accounts. Their raw values are intentionally defined only in the local development seeder.

| `user01@example.com` | `debug-reset-token-001-user01@example.com` |
| `user02@example.com` | `debug-reset-token-002-user02@example.com` |
| `user03@example.com` | `debug-reset-token-003-user03@example.com` |
| `user04@example.com` | `debug-reset-token-004-user04@example.com` |
| `user05@example.com` | `debug-reset-token-005-user05@example.com` |
| `user06@example.com` | `debug-reset-token-006-user06@example.com` |
| `user07@example.com` | `debug-reset-token-007-user07@example.com` |
| `user08@example.com` | `debug-reset-token-008-user08@example.com` |
| `user09@example.com` | `debug-reset-token-009-user09@example.com` |
| `user10@example.com` | `debug-reset-token-010-user10@example.com` |
| `user11@example.com` | `debug-reset-token-011-user11@example.com` |
| `user12@example.com` | `debug-reset-token-012-user12@example.com` |
| `user13@example.com` | `debug-reset-token-013-user13@example.com` |
| `user14@example.com` | `debug-reset-token-014-user14@example.com` |
| `user15@example.com` | `debug-reset-token-015-user15@example.com` |
| `user16@example.com` | `debug-reset-token-016-user16@example.com` |
| `user17@example.com` | `debug-reset-token-017-user17@example.com` |
| `user18@example.com` | `debug-reset-token-018-user18@example.com` |
| `user19@example.com` | `debug-reset-token-019-user19@example.com` |
| `user20@example.com` | `debug-reset-token-020-user20@example.com` |
| `user21@example.com` | `debug-reset-token-021-user21@example.com` |
| `user22@example.com` | `debug-reset-token-022-user22@example.com` |
| `user23@example.com` | `debug-reset-token-023-user23@example.com` |
| `user24@example.com` | `debug-reset-token-024-user24@example.com` |
| `user25@example.com` | `debug-reset-token-025-user25@example.com` |

Reset-token state rotation by index:

- index 5, 10, 15, 20, 25: already used (`used_at` set)
- index 2, 7, 12, 17, 22: expired
- all others: unexpired and unconsumed (usable in `/password-reset/:token`)

## Other deterministic test IDs

Refresh and access revocation entries are deterministic and can be inspected in SQLite when debugging those branches:

| Email                | Refresh token hash input                     | Access JTI             |
| -------------------- | -------------------------------------------- | ---------------------- |
| `user01@example.com` | `debug-refresh-token-001-user01@example.com` | `debug-access-jti-001` |
| `user02@example.com` | `debug-refresh-token-002-user02@example.com` | `debug-access-jti-002` |
| `user03@example.com` | `debug-refresh-token-003-user03@example.com` | `debug-access-jti-003` |
| `user04@example.com` | `debug-refresh-token-004-user04@example.com` | `debug-access-jti-004` |
| `user05@example.com` | `debug-refresh-token-005-user05@example.com` | `debug-access-jti-005` |
| `user06@example.com` | `debug-refresh-token-006-user06@example.com` | `debug-access-jti-006` |
| `user07@example.com` | `debug-refresh-token-007-user07@example.com` | `debug-access-jti-007` |
| `user08@example.com` | `debug-refresh-token-008-user08@example.com` | `debug-access-jti-008` |
| `user09@example.com` | `debug-refresh-token-009-user09@example.com` | `debug-access-jti-009` |
| `user10@example.com` | `debug-refresh-token-010-user10@example.com` | `debug-access-jti-010` |
| `user11@example.com` | `debug-refresh-token-011-user11@example.com` | `debug-access-jti-011` |
| `user12@example.com` | `debug-refresh-token-012-user12@example.com` | `debug-access-jti-012` |
| `user13@example.com` | `debug-refresh-token-013-user13@example.com` | `debug-access-jti-013` |
| `user14@example.com` | `debug-refresh-token-014-user14@example.com` | `debug-access-jti-014` |
| `user15@example.com` | `debug-refresh-token-015-user15@example.com` | `debug-access-jti-015` |
| `user16@example.com` | `debug-refresh-token-016-user16@example.com` | `debug-access-jti-016` |
| `user17@example.com` | `debug-refresh-token-017-user17@example.com` | `debug-access-jti-017` |
| `user18@example.com` | `debug-refresh-token-018-user18@example.com` | `debug-access-jti-018` |
| `user19@example.com` | `debug-refresh-token-019-user19@example.com` | `debug-access-jti-019` |
| `user20@example.com` | `debug-refresh-token-020-user20@example.com` | `debug-access-jti-020` |
| `user21@example.com` | `debug-refresh-token-021-user21@example.com` | `debug-access-jti-021` |
| `user22@example.com` | `debug-refresh-token-022-user22@example.com` | `debug-access-jti-022` |
| `user23@example.com` | `debug-refresh-token-023-user23@example.com` | `debug-access-jti-023` |
| `user24@example.com` | `debug-refresh-token-024-user24@example.com` | `debug-access-jti-024` |
| `user25@example.com` | `debug-refresh-token-025-user25@example.com` | `debug-access-jti-025` |
