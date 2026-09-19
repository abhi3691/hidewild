import React, { useEffect, useState } from "react";
import { MAPS } from "@hidewild/game/world";
export function Rankings({ entries = [] }) {
  return (
    <div className="rankings">
      <p>25 XP per completed round · 100 XP for a win · 10 XP per tag</p>
      {!entries.length ? (
        <p>Complete a round to enter the leaderboard.</p>
      ) : (
        <ol>
          {entries.map((p) => (
            <li key={p.id}>
              <span>
                <strong>{p.name}</strong>
                <small>
                  Lv. {p.level} · {p.badge}
                </small>
              </span>
              <span>
                {p.xp} XP
                <small>
                  {p.wins} wins · {p.tags} tags
                </small>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
export function LobbyHub({ join, busy, profile }) {
  const [rooms, setRooms] = useState([]),
    [entries, setEntries] = useState([]),
    [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    async function refresh() {
      if (pending) return;
      pending = true;
      try {
        const base = (import.meta.env.VITE_GAME_SERVER_URL || "").replace(
          /\/$/,
          "",
        );
        const responses = await Promise.all(
          ["rooms", "leaderboard"].map((path) =>
            fetch(`${base}/api/${path}`, {
              signal: AbortSignal.any([
                controller.signal,
                AbortSignal.timeout(15000),
              ]),
            }),
          ),
        );
        if (responses.some((r) => !r.ok)) throw new Error();
        const [r, l] = await Promise.all(responses.map((r) => r.json()));
        setRooms(r);
        setEntries(l);
        setError("");
      } catch {
        if (!controller.signal.aborted)
          setError("Public rooms are temporarily unavailable. Retrying…");
      } finally {
        pending = false;
      }
    }
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, []);
  return (
    <section className="lobby-hub">
      {profile && (
        <p className="profile-badge">
          Lv. {profile.level} · {profile.badge} <span>{profile.xp} XP</span>
        </p>
      )}
      <h2>Public rooms</h2>
      <button className="primary" disabled={busy} onClick={() => join("quick")}>
        Quick join a room
      </button>
      <small>Matches your map and seeker count, or starts a fresh room.</small>
      {error && <p role="status">{error}</p>}
      <details>
        <summary>
          Browse open rooms{rooms.length ? ` (${rooms.length})` : ""}
        </summary>
        {!rooms.length && !error && (
          <p>No open rooms yet. Quick join creates one.</p>
        )}
        <div className="public-rooms">
          {rooms.map((r) => (
            <button
              key={r.code}
              disabled={busy}
              onClick={() => join("public", r.code)}
            >
              <strong>{MAPS[r.map]?.name}</strong>
              <small>
                {r.players}/{r.capacity} players · {r.code} · {r.seekers || 1} seekers
              </small>
              <span>Join →</span>
            </button>
          ))}
        </div>
      </details>
      <details>
        <summary>Leaderboard</summary>
        <Rankings entries={entries} />
      </details>
      <small>
        Progress is saved for this browser. Keep its site data to retain your
        player profile.
      </small>
    </section>
  );
}
