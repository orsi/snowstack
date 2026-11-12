/**
 * Public services explainer page.
 *
 * Lists the four categories of service the product depends on and the
 * Canadian-owned companies we use for each one, with where they are based and
 * how long they have been operating.
 */
import type { Route } from "./+types/services";

type Company = {
  name: string;
  url: string;
  detail: string;
};

type Category = {
  title: string;
  purpose: string;
  companies: Company[];
};

const categories: Category[] = [
  {
    title: "Domain Registration",
    purpose:
      "Names, renewals, and DNS control, handled by Canadian registrars.",
    companies: [
      {
        name: "rebel.com",
        url: "https://www.rebel.com",
        detail: "Ottawa, Ontario · nearly three decades",
      },
      {
        name: "webnames.ca",
        url: "https://www.webnames.ca",
        detail: "Vancouver, British Columbia · since 2000",
      },
    ],
  },
  {
    title: "Payment Processing",
    purpose:
      "Card processing that keeps card data and PCI scope out of our app.",
    companies: [
      {
        name: "Helcim",
        url: "https://www.helcim.com",
        detail: "Calgary, Alberta · founded 2006",
      },
      {
        name: "Paystone",
        url: "https://www.paystone.com",
        detail: "London, Ontario · founded 2009",
      },
      {
        name: "Clearly Payments",
        url: "https://www.clearlypayments.com",
        detail: "Vancouver, British Columbia · founded 2018",
      },
    ],
  },
  {
    title: "Email",
    purpose:
      "Transactional and commercial email, stored in Canada and built for CASL.",
    companies: [
      {
        name: "Envoke",
        url: "https://www.envoke.com",
        detail: "Toronto, Ontario · founded 2007",
      },
      {
        name: "HonkIO",
        url: "https://honkio.ca",
        detail: "Canada · data stored in Canada",
      },
      {
        name: "Cakemail",
        url: "https://www.cakemail.com",
        detail: "Montréal, Québec · founded 2007",
      },
    ],
  },
  {
    title: "Compute",
    purpose:
      "The app and database, running on Canadian-owned infrastructure in Canadian data centres.",
    companies: [
      {
        name: "FFxF",
        url: "https://ffxf.net",
        detail: "Montréal, Québec · Canadian-owned",
      },
      {
        name: "Canner",
        url: "https://canner.ca",
        detail: "Montréal, Québec · Canadian-owned",
      },
    ],
  },
];

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Services" },
    {
      name: "description",
      content:
        "The Canadian-owned companies we use for domain registration, payment processing, email, and compute.",
    },
  ];
}

export default function Page() {
  return (
    <main className="m-auto w-full max-w-3xl px-4 py-16 text-white">
      <p className="font-mono text-[10px] tracking-[0.25em] text-white/35 uppercase">
        services
      </p>
      <h1 className="mt-3 font-mono text-3xl sm:text-4xl">
        The services behind our Canadian stack
      </h1>
      <p className="mt-4 text-sm leading-7 text-white/75">
        Canadian-owned providers for the specialized and regulated parts of the
        stack.
      </p>

      <div className="mt-10 space-y-8 text-sm leading-7 text-white/75">
        {categories.map((category) => (
          <section key={category.title}>
            <h2 className="font-mono text-lg text-white">{category.title}</h2>
            <p className="mt-1">{category.purpose}</p>

            <ul className="mt-3 border-t border-white/8">
              {category.companies.map((company) => (
                <li
                  key={company.name}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-white/8 py-2"
                >
                  <a
                    href={company.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-sm text-white underline-offset-4 hover:underline"
                  >
                    {company.name}
                  </a>
                  <span className="text-xs text-white/45">
                    {company.detail}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
