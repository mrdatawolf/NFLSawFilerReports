"use client";

import { SourceState } from "../../components/source-state";
import { useEffect, useState } from "react";
import { choices, currentDisplay, defaults, saveDisplay, type Display } from "../../lib/display";

const groups = { mode: "Mode", theme: "Theme", density: "Layout" };

export default function Settings() {
  const [display, setDisplay] = useState(defaults);
  useEffect(() => setDisplay(currentDisplay()), []);

  function select(next: Display) {
    saveDisplay(next);
    setDisplay(next);
  }

  return <>
    <SourceState results={[]} />
    <h1>Settings</h1>
    <p className="intro">Changes apply immediately in this browser. Auto follows your device’s color scheme.</p>
    {(Object.keys(groups) as (keyof Display)[]).map(group =>
      <fieldset className="settings" key={group}>
        <legend>{groups[group]}</legend>
        {choices[group].map(value =>
          <label key={value}>
            <input type="radio" name={group} value={value} checked={display[group] === value}
              onChange={() => select({ ...display, [group]: value })} />
            {value === "high-performance" ? "High-Performance (ISA-101)" :
              value === "scada" ? "SCADA" : value[0].toUpperCase() + value.slice(1)}
          </label>)}
      </fieldset>)}
    <button onClick={() => select(defaults)}>Reset to defaults</button>
  </>;
}
