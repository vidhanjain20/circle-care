import Link from "next/link";

const screens = [
  ["/elder", "Older person"],
  ["/v/nikki", "Volunteer: Nikki"],
  ["/v/sam", "Volunteer: Sam"],
  ["/network", "Judge screen"],
  ["/family", "Family"],
];

export default function Home() {
  return (
    <main className="p-8">
      <h1 className="text-3xl font-bold">Circle</h1>
      <p className="mt-2">Ask once. Someone you trust says yes.</p>
      <ul className="mt-6 space-y-3">
        {screens.map(([href, label]) => (
          <li key={href}>
            <Link className="text-xl underline" href={href}>{label}</Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
