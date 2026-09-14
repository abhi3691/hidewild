import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
const children = [];
let closing = false;
function stop(code = 0) {
  if (closing) return;
  closing = true;
  children.forEach((child) => child.kill("SIGTERM"));
  process.exit(code);
}
function launch(workspace) {
  const child = spawn("npm", ["run", "dev", "--workspace", workspace], {
    stdio: "inherit",
  });
  children.push(child);
  child.on("error", (error) => {
    console.error(error.message);
    stop(1);
  });
  child.on("exit", (code) => stop(code ?? 1));
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop());
launch("@hidewild/api");
const health = `http://127.0.0.1:${process.env.PORT || 3011}/api/health`;
let ready = false;
for (let attempt = 0; attempt < 120 && !closing; attempt++) {
  try {
    const response = await fetch(health, { signal: AbortSignal.timeout(1000) });
    if (response.ok) {
      ready = true;
      break;
    }
  } catch {}
  await delay(250);
}
if (!ready) {
  console.error("Backend did not become ready. Check the API error above.");
  stop(1);
}
launch("@hidewild/web");
