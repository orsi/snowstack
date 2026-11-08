/**
 * Public services explainer page.
 *
 * This page outlines the core services we rely on and why they matter as part
 * of a complete Canadian-run technology stack. Helcim is one example: a
 * Canadian payment provider that helps us keep card data and compliance scope
 * outside of our own application wherever possible.
 */
import { Link } from "react-router";
import type { Route } from "./+types/services";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Services" },
    {
      name: "description",
      content:
        "Learn about the services that make up our Canadian technology stack and why we choose them.",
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

      <div className="mt-8 space-y-7 text-sm leading-7 text-white/75">
        <p>
          A modern product is not just one app. It is a system: auth, domains,
          billing, communication, storage, monitoring, and the services that
          keep all of it secure and dependable.
        </p>

        <p>
          The goal is to use best-fit services for the job instead of trying to
          do everything ourselves. That makes the product easier to operate,
          easier to scale, and easier to keep aligned with Canadian
          requirements.
        </p>

        <section>
          <h2 className="font-mono text-lg text-white">
            Why we use external services
          </h2>
          <p className="mt-3">
            Some parts of a stack are specialized, regulated, or operationally
            sensitive. Payment processing is one example. Card data, compliance
            scope, and trust all depend on how those systems are handled.
          </p>
        </section>

        <section>
          <h2 className="font-mono text-lg text-white">Helcim</h2>
          <p className="mt-3">
            Helcim is a Canadian payment provider and a good fit for this model.
            We use it to keep payment handling in a dedicated environment built
            for card processing instead of making our own application the direct
            place where card data is collected or stored.
          </p>
          <p className="mt-3">
            That reduces our compliance burden, lowers technical risk, and keeps
            our application more focused on the customer experience. It is one
            of the services we rely on because it is a better fit than trying to
            own every layer ourselves.
          </p>
        </section>

        <section>
          <h2 className="font-mono text-lg text-white">The broader idea</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>use specialized tools for specialized work</li>
            <li>keep sensitive data in the right hands</li>
            <li>reduce compliance and operational burden</li>
            <li>build a stack that can run cleanly and legally in Canada</li>
          </ul>
        </section>

        <section>
          <h2 className="font-mono text-lg text-white">
            What this means for us
          </h2>
          <p className="mt-3">
            Our stack is not just a frontend and a database. It is a set of
            tools and providers that each do a job better than we would do it
            in-house. That creates a complete Canadian-run foundation that is
            easier to trust, easier to secure, and easier to scale.
          </p>
        </section>

        <div className="border-maroon-500/30 bg-maroon-500/5 rounded border p-5">
          <p className="text-maroon-300 font-mono text-[10px] tracking-[0.22em] uppercase">
            summary
          </p>
          <p className="mt-3">
            We are intentionally choosing services that reduce risk and increase
            focus. Helcim is one example of that philosophy: a Canadian provider
            that helps us operate in a more secure, compliant, and operationally
            sound way.
          </p>
        </div>
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          to="/"
          className="rounded border border-white/10 px-3 py-2 text-sm text-white/70 transition-colors hover:border-white/20 hover:text-white"
        >
          ← home
        </Link>
        <Link
          to="/signup"
          className="bg-maroon-600 hover:bg-maroon-500 rounded px-3 py-2 text-sm text-white transition-colors"
        >
          create account
        </Link>
      </div>
    </main>
  );
}
