import { useState, useRef } from "react";
import {
  Menu,
  Plus,
  X,
  Circle,
  CheckCircle2,
  Wallet,
  CalendarDays,
  HeartPulse,
  ListChecks,
  ChevronRight,
} from "lucide-react";
import Landscape from "./Landscape";
import "./preview.css";

export default function MobilePreview({ mode }: { mode: string }) {
  const [tasks, setTasks] = useState([
    "Plan the weekend",
    "Pick up groceries",
    "Book a haircut",
  ]);
  const [done, setDone] = useState<number[]>([0]);
  const [sheet, setSheet] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  function open(name: string) {
    setSheet(name);
    dialog.current?.showModal();
  }
  const cards = [
    {
      name: "Tasks",
      icon: ListChecks,
      value: tasks.length - done.length + " left",
      rows: [],
    },
    {
      name: "Calendar",
      icon: CalendarDays,
      value: "2 events",
      rows: ["10:30 AM · Design review", "6:00 PM · Dinner with Alex"],
    },
    {
      name: "Finance",
      icon: Wallet,
      value: "$42.50",
      rows: ["Coffee · $5.50", "Lunch · $15", "Transit · $22"],
    },
    {
      name: "Health",
      icon: HeartPulse,
      value: "6,420 steps",
      rows: ["Morning walk · 32 min", "Sleep · 7 h 45 min"],
    },
  ];
  const list = tasks.map((t, i) => (
    <button
      key={i}
      aria-pressed={done.includes(i)}
      onClick={() =>
        setDone(done.includes(i) ? done.filter((x) => x !== i) : [...done, i])
      }
    >
      {done.includes(i) ? <CheckCircle2 /> : <Circle />}
      {t}
    </button>
  ));
  const tiles = cards.map(({ name, icon: Icon, value }) => (
    <button key={name} onClick={() => open(name)}>
      <Icon />
      {name}
      <strong>{value}</strong>
    </button>
  ));
  return (
    <div className={"prototype " + mode}>
      <div
        className="demoLinks"
        role="navigation"
        aria-label="Compare previews"
      >
        {["today", "tiles", "agenda"].map((name, i) => (
          <a
            key={name}
            aria-current={mode === name ? "page" : undefined}
            href={i === 0 ? "/previews.html" : "/" + name + ".html"}
          >
            {i + 1} {name}
          </a>
        ))}
      </div>
      <div className="pbar">
        <button aria-label="Menu" onClick={() => open("Menu")}>
          <Menu />
        </button>
        <b>Aster</b>
        <small>{mode} · demo</small>
      </div>
      <div className="vista">
        <Landscape />
        <div>
          <small>
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </small>
          <h1>
            {mode === "agenda"
              ? "Your day"
              : mode === "tiles"
                ? "Overview"
                : "Hi, Bob"}
          </h1>
          {mode === "today" && (
            <span>{tasks.length - done.length} tasks left · 2 events</span>
          )}
        </div>
      </div>
      {mode === "tiles" ? (
        <>
          <div className="tileset">{tiles}</div>
          <h2>Up next</h2>
        </>
      ) : mode === "today" ? (
        <h2>Up next</h2>
      ) : null}
      {mode === "agenda" ? (
        <div className="timeline">
          {["9 AM", "10:30", "1 PM", "4 PM", "6 PM"].map((time, i) => (
            <div key={time}>
              <small>{time}</small>
              {i === 1 || i === 4 ? (
                <button onClick={() => open("Calendar")}>
                  {cards[1].rows[i === 1 ? 0 : 1].split(" · ")[1]}
                  <ChevronRight />
                </button>
              ) : (
                list[i === 0 ? 0 : i - 1]
              )}
            </div>
          ))}
          {list.slice(3)}
        </div>
      ) : (
        <>
          <button className="nextEvent" onClick={() => open("Calendar")}>
            <CalendarDays />
            <span>
              Design review
              <br />
              <small>10:30 AM – 11:00 AM</small>
            </span>
            <ChevronRight />
          </button>
          {mode === "today" && (
            <>
              <h2>
                Priorities · {done.length}/{tasks.length}
              </h2>
              <div className="tasklist">{list}</div>
            </>
          )}
        </>
      )}
      <div className="pdock">
        <a href="/">Exit demo</a>
        <button onClick={() => open("New task")}>
          <Plus />
          Add task
        </button>
      </div>
      <dialog
        ref={dialog}
        className={sheet === "Menu" ? "drawer" : ""}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <section>
          <div className="pbar">
            <h2>{sheet}</h2>
            <button aria-label="Close" onClick={() => dialog.current?.close()}>
              <X />
            </button>
          </div>
          {sheet === "Menu" ? (
            tiles
          ) : sheet === "Tasks" ? (
            list
          ) : sheet === "New task" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const title = String(
                  new FormData(e.currentTarget).get("task"),
                ).trim();
                if (title) {
                  setTasks([...tasks, title]);
                  open("Tasks");
                }
              }}
            >
              <input
                placeholder="Task title"
                aria-label="Task title"
                name="task"
                required
              />
              <button>Add to demo</button>
            </form>
          ) : (
            cards
              .find((c) => c.name === sheet)
              ?.rows.map((row) => <p key={row}>{row}</p>)
          )}
        </section>
      </dialog>
    </div>
  );
}
