import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const userLookup = `
import mongoose from "mongoose";
import User from "./dist/model/User.js";
try {
  await mongoose.connect(process.env.MONGO_URI, { dbName: process.env.MONGO_DB_NAME || "TheReadingRetreat" });
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const user = email ? await User.findOne({ email }).select("_id").lean() : null;
  if (!user) throw new Error("admin account unavailable");
  process.stdout.write(JSON.stringify({ authorId: String(user._id) }));
} catch {
  process.stderr.write("Could not resolve the configured project author. Sign in once and retry.\\n");
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
`;

function dockerNode(service, source) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "docker",
      ["compose", "--env-file", "frontend/.env.local", "exec", "-T", service, "node", "--input-type=module", "-"],
      { cwd: root, stdio: ["pipe", "pipe", "pipe"] }
    );
    let stdout = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stdin.end(source);
    child.once("error", () => reject(new Error("Could not run the local seed helper. Check Docker Desktop and the Compose stack.")));
    child.once("close", (code) => code === 0
      ? resolve(stdout.trim())
      : reject(new Error("The local seed helper failed. Check that the stack is healthy and the admin account exists.")));
  });
}

const { authorId } = JSON.parse(await dockerNode("user", userLookup));
const seedProgram = `
import { randomUUID } from "node:crypto";
import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DB_URL);
const author = ${JSON.stringify(authorId)};
const stories = ${JSON.stringify([
  {
    title: "The quiet ritual of a slow morning",
    description: "A small beginning can change the shape of a day.",
    category: "Health",
    image: "/reading-covers/slow-morning.svg",
    tags: ["slow living", "rituals", "wellbeing"],
    content: `<p>For a long time, I thought a good morning had to be impressive. It needed a perfect routine, an early alarm, and a long list of habits completed before the rest of the world woke up. I kept trying to borrow someone else's version of calm.</p><p>What helped was much smaller. I started opening the window before I reached for my phone. I let the kettle hum while the light moved across the kitchen wall. Some mornings I wrote one sentence in a notebook; other mornings I simply sat with my tea and watched the street come to life.</p><p>None of those things made the day effortless. They did something gentler: they gave me a moment to arrive in it. When the calendar is loud, a quiet ritual becomes a little doorway back to yourself. It is not a productivity trick. It is a reminder that your attention belongs to you before it belongs to the day.</p><p>Choose one small thing that feels kind. Repeat it when you can. Let the ritual be ordinary enough to keep.</p>`,
  },
  {
    title: "A library is a city made of borrowed time",
    description: "Every shelf is a collection of lives we can visit for an afternoon.",
    category: "Education",
    image: "/reading-covers/library-city.svg",
    tags: ["books", "learning", "community"],
    content: `<p>A library feels like a city whose streets are made from sentences. There are bright avenues where new releases gather, quiet side roads for old paperbacks, and familiar corners where someone has left a note in the margin of a book you have not opened yet.</p><p>When I was younger, I went there to find answers for school. Later I went because I wanted company without conversation. I learned that a room full of readers has its own kind of warmth: each person is alone with a book, and nobody is alone in the room.</p><p>The best part is the borrowing. We take a story home for a little while, carry another person's questions through a bus ride or a slow evening, then return the book so the next reader can find it. Knowledge moves hand to hand. The book stays, but each reading changes its shape a little.</p><p>Maybe that is why libraries feel generous. They ask us to be curious and careful at the same time. We can wander without buying a ticket, sit without needing a reason, and leave with a new thought tucked under our arm.</p>`,
  },
  {
    title: "Leave room for the scenic route",
    description: "The detour is sometimes where a place begins to feel like yours.",
    category: "Travel",
    image: "/reading-covers/scenic-route.svg",
    tags: ["travel", "slow living", "curiosity"],
    content: `<p>We had planned to cross the town in twenty minutes. The map offered a straight line, the kind that makes a place look simple from above. Then a hand-painted sign pointed toward a lane beside the river, and we decided to see where it went.</p><p>The lane took us past a garden full of late flowers, a bakery with its door propped open, and a small bridge where two children were trying to skip stones. We found no landmark worth photographing. We found the sound of a place carrying on with its day.</p><p>Travel is often described as a list of things to see. Lists are useful, but they can make every hour feel like a race. A little unplanned time lets the ordinary details catch up with us: the taste of a local pastry, the names people give their streets, the way afternoon light settles on a wall.</p><p>Now I leave one space open in every itinerary. It is not wasted time. It is an invitation to notice. If the road bends, we can follow it. If nothing happens, we still get to be there without hurrying past.</p>`,
  },
])};
let created = 0;
for (const story of stories) {
  const rows = await sql\`INSERT INTO blogs (title, description, image, blogcontent, category, author, status, tags, read_time_minutes)
    SELECT \${story.title}, \${story.description}, \${story.image}, \${story.content}, \${story.category}, \${author}, 'published', \${JSON.stringify(story.tags)}::jsonb, 1
    WHERE NOT EXISTS (SELECT 1 FROM blogs WHERE title = \${story.title} AND author = \${author})
    RETURNING id\`;
  created += rows.length;
}
if (created) {
  const eventId = randomUUID();
  await sql\`INSERT INTO cache_invalidation_outbox (event_id, keys) VALUES (\${eventId}, '["blogs:*"]'::jsonb)\`;
}
console.log(JSON.stringify({ created, total: stories.length }));
`;

const result = JSON.parse(await dockerNode("author", seedProgram));
console.log(`${result.created} demo stories added; ${result.total} sample stories are available. Run this command again safely to check for missing samples.`);
