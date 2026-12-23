import React, { useState, useRef, useEffect } from "react";
import { X } from "lucide-react";
export function Chart({
  values,
  labels,
}: {
  values: number[];
  labels: string[];
}) {
  const [hover, set] = useState(-1),
    min = Math.min(...values),
    range = Math.max(...values) - min || 1;
  const points = values.map((v, i) => [
    (i * 500) / (values.length - 1 || 1),
    92 - (82 * (v - min)) / range,
  ]);
  const id = React.useId();
  return (
    <div
      className="plot"
      onMouseLeave={() => set(-1)}
      onMouseMove={(e) =>
        set(
          Math.round(
            ((e.clientX - e.currentTarget.getBoundingClientRect().left) /
              e.currentTarget.clientWidth) *
              (values.length - 1),
          ),
        )
      }
    >
      <svg
        viewBox="0 0 500 100"
        preserveAspectRatio="none"
        role="img"
        aria-label={values.join(", ")}
      >
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".34" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon
          points={"0,100 " + points.join(" ") + " 500,100"}
          fill={"url(#" + id + ")"}
        />
        <polyline
          points={points.join(" ")}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          vectorEffect="non-scaling-stroke"
        />
        {points[hover] && (
          <line
            x1={points[hover][0]}
            x2={points[hover][0]}
            y2="100"
            stroke="currentColor"
          />
        )}
      </svg>
      <small>
        {hover >= 0 && labels[hover]
          ? labels[hover] + " · " + values[hover].toLocaleString()
          : labels[0] + " — " + labels.at(-1)}
      </small>
    </div>
  );
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <header>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </section>
    </dialog>
  );
}
