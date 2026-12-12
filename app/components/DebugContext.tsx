import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router";

export const debugRegistrationPresets = {
  default: {
    firstName: "Debug",
    lastName: "User",
    orgName: "Debug Labs",
    email: "debug@example.com",
    phone: "4165550123",
    address1: "123 Example Street",
    address2: "Suite 5",
    city: "Toronto",
    state: "ON",
    postalCode: "M5V 2T6",
    country: "CA",
    legalType: "CCT",
    period: "1",
  },
  alternate: {
    firstName: "Canada",
    lastName: "Tester",
    orgName: "Dev Registry",
    email: "canada.tester@example.com",
    phone: "6135550123",
    address1: "456 Test Avenue",
    address2: "Unit 2",
    city: "Ottawa",
    state: "ON",
    postalCode: "K1P 5J6",
    country: "CA",
    legalType: "RES",
    period: "2",
  },
  corp: {
    firstName: "Nadia",
    lastName: "Morin",
    orgName: "Northstar Creative Studio",
    email: "nadia.morin@northstar.example",
    phone: "5145550134",
    address1: "88 Rue Saint-Laurent",
    address2: "Suite 300",
    city: "Montreal",
    state: "QC",
    postalCode: "H2Z 1N8",
    country: "CA",
    legalType: "CCO",
    period: "3",
  },
  nonprofit: {
    firstName: "Priya",
    lastName: "Dhillon",
    orgName: "Open Commons Foundation",
    email: "priya@opencommons.example",
    phone: "4035550186",
    address1: "404 Riverfront Crescent",
    address2: "Floor 2",
    city: "Calgary",
    state: "AB",
    postalCode: "T2P 2M6",
    country: "CA",
    legalType: "ASS",
    period: "2",
  },
} as const;

export const debugSignInAccounts = [
  {
    label: "Debug user 01",
    email: "debug-user-01@example.com",
    password: "Debug-Pass-01!",
  },
  {
    label: "Debug user 02",
    email: "debug-user-02@example.com",
    password: "Debug-Pass-02!",
  },
  {
    label: "Debug user 07",
    email: "debug-user-07@example.com",
    password: "Debug-Pass-07!",
  },
] as const;

export type DebugRegistrationPreset =
  (typeof debugRegistrationPresets)[keyof typeof debugRegistrationPresets];

export type DebugContextValue = {
  enabled: boolean;
  registrationPreset: DebugRegistrationPreset;
  registrationPresets: typeof debugRegistrationPresets;
  setRegistrationPreset: (preset: DebugRegistrationPreset) => void;
  applyRegistrationPreset: (preset: DebugRegistrationPreset) => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
};

const DebugContext = createContext<DebugContextValue | null>(null);

const fallbackContext: DebugContextValue = {
  enabled: false,
  registrationPreset: debugRegistrationPresets.default,
  registrationPresets: debugRegistrationPresets,
  setRegistrationPreset: () => undefined,
  applyRegistrationPreset: () => undefined,
  isOpen: false,
  setIsOpen: () => undefined,
};

const debugCharset = "abcdefghijklmnopqrstuvwxyz0123456789";

function generateRandomDebugDomain() {
  const length = 5 + Math.floor(Math.random() * 3);
  let name = "";
  for (let index = 0; index < length; index += 1) {
    name += debugCharset[Math.floor(Math.random() * debugCharset.length)];
  }
  return `${name}.ca`;
}

export function DebugContextProvider({ children }: { children: ReactNode }) {
  const isDev = import.meta.env.DEV;
  const location = useLocation();
  const isRegisterRoute = location.pathname === "/domains/register";

  const [registrationPreset, setRegistrationPreset] =
    useState<DebugRegistrationPreset>(debugRegistrationPresets.default);
  const [isOpen, setIsOpen] = useState(false);
  const [debugRegisterDomain, setDebugRegisterDomain] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (!isDev) return;
    setDebugRegisterDomain(generateRandomDebugDomain());
  }, [isDev]);

  const applyFieldValue = (
    form: HTMLFormElement,
    name: string,
    value: string | boolean,
  ) => {
    const field = form.elements.namedItem(name) as
      HTMLInputElement | HTMLSelectElement | null;

    if (!field) return;

    if (field instanceof HTMLInputElement && field.type === "checkbox") {
      field.checked = Boolean(value);
      field.dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }

    field.value = String(value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  };

  const getRegistrationForm = () =>
    document.getElementById(
      "domain-registration-form",
    ) as HTMLFormElement | null;

  const applyRegistrationPreset = (preset: DebugRegistrationPreset) => {
    const form = getRegistrationForm();
    if (!form) return;

    applyFieldValue(form, "firstName", preset.firstName);
    applyFieldValue(form, "lastName", preset.lastName);
    applyFieldValue(form, "orgName", preset.orgName ?? "");
    applyFieldValue(form, "email", preset.email);
    applyFieldValue(form, "phone", preset.phone);
    applyFieldValue(form, "address1", preset.address1);
    applyFieldValue(form, "address2", preset.address2 ?? "");
    applyFieldValue(form, "city", preset.city);
    applyFieldValue(form, "state", preset.state ?? "");
    applyFieldValue(form, "postalCode", preset.postalCode);
    applyFieldValue(form, "country", preset.country);
    applyFieldValue(form, "legalType", preset.legalType);
    setRegistrationPreset(preset);
  };

  useEffect(() => {
    if (!isDev) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "d") {
        event.preventDefault();
        setIsOpen((open) => !open);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDev]);

  const value = useMemo<DebugContextValue>(
    () => ({
      enabled: isDev,
      registrationPreset,
      registrationPresets: debugRegistrationPresets,
      setRegistrationPreset,
      applyRegistrationPreset,
      isOpen,
      setIsOpen,
    }),
    [isDev, registrationPreset, isOpen],
  );

  if (!isDev) {
    return <>{children}</>;
  }

  return (
    <DebugContext.Provider value={value}>
      <div className="relative flex min-h-screen flex-col">
        {children}

        <button
          type="button"
          onClick={() => setIsOpen((open) => !open)}
          className="fixed right-4 bottom-4 z-50 cursor-pointer rounded-full border border-white/15 bg-black/80 px-3 py-2 text-[10px] font-medium tracking-[0.2em] text-white/80 uppercase shadow-lg backdrop-blur transition hover:border-white/30 hover:text-white"
        >
          Debug
        </button>

        <aside
          className={[
            "fixed top-0 right-0 z-40 h-full w-80 border-l border-white/10 bg-[#090909] p-4 shadow-2xl transition-transform duration-200",
            isOpen ? "translate-x-0" : "translate-x-full",
          ].join(" ")}
          aria-label="Debug tools"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <p className="font-mono text-[10px] tracking-[0.25em] text-white/45 uppercase">
              Debug
            </p>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="cursor-pointer text-sm text-white/55 hover:text-white"
            >
              Close
            </button>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <p className="mb-2 text-xs tracking-[0.2em] text-white/45 uppercase">
                Quick links
              </p>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    const domain =
                      debugRegisterDomain ?? generateRandomDebugDomain();
                    setDebugRegisterDomain(generateRandomDebugDomain());
                    const form = document.createElement("form");
                    form.method = "post";
                    form.action = "/login";

                    const emailInput = document.createElement("input");
                    emailInput.type = "hidden";
                    emailInput.name = "email";
                    emailInput.value = debugSignInAccounts[0].email;

                    const passwordInput = document.createElement("input");
                    passwordInput.type = "hidden";
                    passwordInput.name = "password";
                    passwordInput.value = debugSignInAccounts[0].password;

                    const returnToInput = document.createElement("input");
                    returnToInput.type = "hidden";
                    returnToInput.name = "returnTo";
                    returnToInput.value = `/domains/register?domain=${domain}`;

                    form.appendChild(emailInput);
                    form.appendChild(passwordInput);
                    form.appendChild(returnToInput);
                    document.body.appendChild(form);
                    form.submit();
                  }}
                  className="w-full cursor-pointer rounded border border-white/10 bg-white/[0.02] px-3 py-2 text-left text-sm text-white/70 transition hover:border-white/20 hover:text-white"
                >
                  Login + register {debugRegisterDomain ?? "a random domain"}
                </button>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs tracking-[0.2em] text-white/45 uppercase">
                Log in as
              </p>
              <div className="space-y-2">
                {debugSignInAccounts.map((account) => (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => {
                      const form = document.createElement("form");
                      form.method = "post";
                      form.action = "/login";

                      const emailInput = document.createElement("input");
                      emailInput.type = "hidden";
                      emailInput.name = "email";
                      emailInput.value = account.email;

                      const passwordInput = document.createElement("input");
                      passwordInput.type = "hidden";
                      passwordInput.name = "password";
                      passwordInput.value = account.password;

                      form.appendChild(emailInput);
                      form.appendChild(passwordInput);
                      document.body.appendChild(form);
                      form.submit();
                    }}
                    className="w-full cursor-pointer rounded border border-white/10 bg-white/[0.02] px-3 py-2 text-left text-sm text-white/70 transition hover:border-white/20 hover:text-white"
                  >
                    {account.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs tracking-[0.2em] text-white/45 uppercase">
                Registration data
              </p>
              <div className="flex gap-2">
                <select
                  value={
                    Object.entries(debugRegistrationPresets).find(
                      ([, preset]) => preset === registrationPreset,
                    )?.[0] ?? "default"
                  }
                  disabled={!isRegisterRoute}
                  onChange={(event) => {
                    const presetKey = event.target
                      .value as keyof typeof debugRegistrationPresets;
                    const nextPreset = debugRegistrationPresets[presetKey];
                    setRegistrationPreset(nextPreset);
                  }}
                  className={[
                    "min-w-0 flex-1 rounded border px-3 py-2 text-sm transition outline-none",
                    isRegisterRoute
                      ? "cursor-pointer border-white/10 bg-[#121212] text-white/80 focus:border-white/25"
                      : "cursor-not-allowed border-white/5 bg-white/[0.01] text-white/35",
                  ].join(" ")}
                >
                  <option value="default">Debug user</option>
                  <option value="alternate">Alternate user</option>
                  <option value="corp">Corp user</option>
                  <option value="nonprofit">Nonprofit user</option>
                </select>
                <button
                  type="button"
                  disabled={!isRegisterRoute}
                  onClick={() => {
                    applyRegistrationPreset(registrationPreset);
                  }}
                  className={[
                    "rounded border px-3 py-2 text-sm transition",
                    isRegisterRoute
                      ? "cursor-pointer border-white/10 bg-white/[0.02] text-white/70 hover:border-white/20 hover:text-white"
                      : "cursor-not-allowed border-white/5 bg-white/[0.01] text-white/35",
                  ].join(" ")}
                >
                  Fill
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </DebugContext.Provider>
  );
}

export function useDebugContext() {
  const context = useContext(DebugContext);
  return context ?? fallbackContext;
}
