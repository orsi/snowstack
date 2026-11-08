export function isValidHostname(hostname: string): boolean {
  const MIN_TLD_LENGTH = 2;
  const MAX_DOMAIN_LENGTH = 253;
  const MAX_LABEL_LENGTH = 63;
  const LOWERCASE_A = "a".charCodeAt(0);
  const LOWERCASE_Z = "z".charCodeAt(0);
  const ZERO = "0".charCodeAt(0);
  const NINE = "9".charCodeAt(0);

  const labels = hostname.split(".");

  return (
    !!hostname &&
    hostname.length <= MAX_DOMAIN_LENGTH &&
    labels.length >= 2 &&
    labels.every((label, index) => {
      const isTld = index === labels.length - 1;

      if (!label || label.length > MAX_LABEL_LENGTH) {
        return false;
      }

      if (isTld) {
        return (
          label.length >= MIN_TLD_LENGTH &&
          [...label].every((character) => character >= "a" && character <= "z")
        );
      }

      if (label.startsWith("-") || label.endsWith("-")) {
        return false;
      }

      return [...label].every((character) => {
        const code = character.charCodeAt(0);

        return (
          (code >= LOWERCASE_A && code <= LOWERCASE_Z) ||
          (code >= ZERO && code <= NINE) ||
          character === "-"
        );
      });
    })
  );
}
