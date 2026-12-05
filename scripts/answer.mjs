// Presenter backup while a helper's screen is unavailable.
// Usage: node scripts/answer.mjs nikki yes    (or: sam no)    BASE=http://localhost:3000 by default
const base = process.env.BASE ?? "http://localhost:3000";
const [person = "nikki", answer = "yes"] = process.argv.slice(2);
const { requests } = await (await fetch(`${base}/api/state`)).json();
const latest = requests.at(-1);
if (!latest) throw new Error("No request yet. Ask on /elder first.");
const reply = await fetch(`${base}/api/requests/${latest.id}/respond`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ personId: person, answer }),
});
console.log(reply.ok ? `${person} said ${answer}.` : `Not accepted: ${await reply.text()}`);
