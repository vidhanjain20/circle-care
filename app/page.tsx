/* eslint-disable @next/next/no-img-element -- one local photo */
import Link from "next/link";

const screens = [
  ["/elder", "I'm Gerald", "Ask your circle for a hand", "bg-brand text-white"],
  ["/network", "The circle", "Watch the right person being found", "bg-mint text-deep"],
  ["/v/nikki", "I'm Nikki", "Next-door neighbour", "bg-peach text-deep"],
  ["/v/sam", "I'm Sam", "Old friend", "bg-sky text-deep"],
  ["/family", "I'm Priya", "Gerald's daughter", "bg-lavender text-deep"],
];

export default function Home() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-5 p-5">
      <div className="relative overflow-hidden rounded-3xl bg-mint">
        <img src="/gerald-garden.webp" alt="" className="absolute inset-y-0 right-0 h-full w-3/5 object-cover [mask-image:linear-gradient(to_right,transparent,black_45%)]" />
        <div className="relative px-7 py-14">
          <h1 className="font-display text-6xl text-deep">Circle</h1>
          <p className="mt-2 max-w-60 text-lg">Ask once. Someone you trust says yes.</p>
        </div>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {screens.map(([href, title, line, colour], i) => (
          <li key={href} className={i === 0 ? "sm:col-span-2" : ""}>
            <Link href={href} className={`block rounded-3xl p-5 transition-transform duration-100 active:scale-[0.98] ${colour}`}>
              <span className="block text-2xl font-bold">{title}</span>
              <span className="block">{line}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">Demo with fictional people. The photo is a generated picture of a fictional person.</p>
    </main>
  );
}
