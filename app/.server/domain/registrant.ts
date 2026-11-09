/**
 * OpenSRS registrant profile bookkeeping.
 *
 * OpenSRS registers every domain under a registrant profile identified by
 * reg_username. To keep a user's domains in one OpenSRS profile, the first
 * successful registration records the username (derived from the user's
 * email) and the domain that created the profile. Later registrations reuse
 * that username and send reg_domain so OpenSRS joins the new domain to the
 * existing profile.
 *
 * The registrant password is generated for each registrar call only; it is
 * never persisted.
 */
import { randomBytes, randomInt } from "node:crypto";
import { getDb, nowSeconds } from "../db";

/** OpenSRS registrant username limits: 3-20 characters, A-Z a-z 0-9. */
const USERNAME_MAX_LENGTH = 20;
const USERNAME_MIN_LENGTH = 3;

/** Retries when another user's email normalizes to the same username. */
const USERNAME_COLLISION_ATTEMPTS = 5;

/**
 * The credentials and profile link to send for a registration.
 */
export type RegistrantIdentity = {
  username: string;
  /**
   * Existing domain whose OpenSRS profile the registration should link to
   * via reg_domain. Undefined until the user's first registration succeeds.
   */
  regDomain?: string;
  /** True when a profile has already been recorded for this user. */
  hasProfile: boolean;
};

function randomAlphanumericCharacters(count: number): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  let suffix = "";
  for (let index = 0; index < count; index += 1) {
    suffix += alphabet[randomInt(alphabet.length)];
  }
  return suffix;
}

/**
 * Derive a registrar-compliant username from the user's email: strip the
 * punctuation out of the whole address and lowercase it, so
 * "jane.doe@example.com" becomes "janedoeexamplecom".
 */
export function registrantUsernameFromEmail(email: string): string {
  let username = "";
  for (const character of email.trim().toLowerCase()) {
    if ("abcdefghijklmnopqrstuvwxyz0123456789".includes(character)) {
      username += character;
    }
  }

  if (username.length > USERNAME_MAX_LENGTH) {
    username = username.slice(0, USERNAME_MAX_LENGTH);
  }

  // An unusual address can strip down below the registrar's minimum, so pad
  // with random digits to reach the required length.
  if (username.length < USERNAME_MIN_LENGTH) {
    username += randomAlphanumericCharacters(
      USERNAME_MIN_LENGTH - username.length,
    );
  }

  return username;
}

/**
 * Generate a registrar-compliant registrant password (10-20 characters) for
 * a single registrar call. base64url of 12 random bytes is 16 characters of
 * A-Z a-z 0-9 plus - and _; the two characters outside OpenSRS's allowed
 * set are replaced. The password is not stored, so a fresh one is generated
 * every time the credentials are needed.
 */
export function generateRegistrantPassword(): string {
  return randomBytes(12)
    .toString("base64url")
    .replaceAll("-", "x")
    .replaceAll("_", "x");
}

/**
 * Resolve the credentials and reg_domain to send for a registration: the
 * stored profile when one exists, otherwise a username derived from the
 * user's email.
 */
export function resolveRegistrantIdentity(
  userId: string,
  userEmail: string,
): RegistrantIdentity {
  const row = getDb()
    .prepare(
      "SELECT reg_username, reg_domain FROM opensrs_registrants WHERE user_id = ?",
    )
    .get(userId) as
    { reg_username: string; reg_domain: string | null } | undefined;

  if (row === undefined) {
    return {
      username: registrantUsernameFromEmail(userEmail),
      hasProfile: false,
    };
  }

  const identity: RegistrantIdentity = {
    username: row.reg_username,
    hasProfile: true,
  };
  if (row.reg_domain !== null) identity.regDomain = row.reg_domain;
  return identity;
}

/**
 * Remember the profile created by a successful registration. Retries with a
 * random username suffix when another user's email normalizes to the same
 * username — emails are intentionally not unique in this system, so two
 * accounts can normalize to the same OpenSRS username.
 */
export function recordRegistrantProfile(
  userId: string,
  userEmail: string,
  regDomain: string,
): void {
  for (let attempt = 0; attempt < USERNAME_COLLISION_ATTEMPTS; attempt += 1) {
    let regUsername = registrantUsernameFromEmail(userEmail);
    if (attempt > 0) {
      // Another user's email normalized to the same username; append a
      // random suffix while staying inside the registrar's 20-character
      // limit.
      const suffix = randomAlphanumericCharacters(2);
      regUsername = `${regUsername.slice(0, USERNAME_MAX_LENGTH - suffix.length)}${suffix}`;
    }

    try {
      getDb()
        .prepare(
          `INSERT INTO opensrs_registrants (user_id, reg_username, reg_domain, created_at)
           VALUES (?, ?, ?, ?)`,
        )
        .run(userId, regUsername, regDomain, nowSeconds());
      return;
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes("opensrs_registrants.reg_username")
      ) {
        continue;
      }
      throw error;
    }
  }

  throw new Error("Could not generate a unique OpenSRS registrant username.");
}
