import { describe, it, expect, vi, afterEach } from "vitest";
import { ASSIGN_TIMEOUT_MS } from "../src/bambu-a1-card";
import { CARD_NAME } from "../src/const";
import { computeState, parseTray, resolveEntities, withRemain } from "../src/bambu-a1-card";
import type { BambuCardConfig, HassObject, HassState } from "../src/types";

const DEV = "dev-a1";
const AMS = "dev-ams";

type Opts = Record<string, string | undefined>;

/** Entities as the bambulab integration (ex bambulab_local) registers them (pt-BR entity ids). */
function mockHass(o: Opts = {}): HassObject & { calls: unknown[] } {
  const tray = (slot: number, color: string | null, type: string | null, remain: number | null, active = false) => ({
    tray_id: slot - 1,
    type,
    color,
    remain,
    active,
    sub_brands: type ? `${type} Basic` : null,
  });
  const defs: Array<[string, string, string, string, Record<string, unknown>?]> = [
    ["binary_sensor.a1_online", DEV, "online", o.online ?? "on"],
    ["sensor.a1_status_da_impressao", DEV, "print_status", o.status ?? "running"],
    ["sensor.a1_etapa", DEV, "stage", o.stage ?? "printing"],
    ["sensor.a1_progresso", DEV, "progress", "42", { unit_of_measurement: "%" }],
    ["sensor.a1_tempo_restante", DEV, "remaining_time", "75", { unit_of_measurement: "min" }],
    ["sensor.a1_camada_atual", DEV, "current_layer", "12"],
    ["sensor.a1_total_de_camadas", DEV, "total_layers", "240"],
    ["sensor.a1_temperatura_do_bico", DEV, "nozzle_temperature", "219.6", { unit_of_measurement: "°C" }],
    ["number.a1_alvo_do_bico", DEV, "nozzle_target", "220", { min: 0, max: 300 }],
    ["sensor.a1_temperatura_da_mesa", DEV, "bed_temperature", "60.1", { unit_of_measurement: "°C" }],
    ["number.a1_alvo_da_mesa", DEV, "bed_target", "60", { min: 0, max: 120 }],
    ["sensor.a1_ventoinha_da_peca", DEV, "part_fan", "0"],
    ["number.a1_ventoinha_da_peca", DEV, "part_fan", "0"],
    ["select.a1_perfil_de_velocidade", DEV, "speed_profile", "standard", { options: ["silent", "standard", "sport", "ludicrous"] }],
    ["light.a1_luz", DEV, "chamber_light", o.light ?? "off"],
    ["sensor.a1_tarefa", DEV, "task_name", "Benchy.gcode.3mf"],
    ["binary_sensor.a1_erro_de_impressao", DEV, "print_error", o.error ?? "off"],
    ["sensor.a1_sinal_wi_fi", DEV, "wifi_signal", "-39"],
    ["button.a1_pausar", DEV, "pause", o.status === "pause" ? "unavailable" : "unknown"],
    ["button.a1_retomar", DEV, "resume", o.status === "pause" ? "unknown" : "unavailable"],
    ["button.a1_parar", DEV, "stop", "unknown"],
    ["button.a1_resfriar", DEV, "cooldown", "unknown"],
    ["sensor.a1_ams_lite_bandeja_2", AMS, "tray", "PETG Basic", tray(2, "000000FF", "PETG", 45)],
    ["sensor.a1_ams_lite_bandeja_1", AMS, "tray", "PLA Basic", tray(1, "00AE42FF", "PLA", 80, true)],
    ["sensor.a1_ams_lite_bandeja_3", AMS, "tray", "empty", tray(3, null, null, null)],
    ["sensor.a1_ams_lite_bandeja_4", AMS, "tray", "Generic PLA", tray(4, "FFFFFFFF", "PLA", null)],
    ["sensor.outra_status", "other", "print_status", "idle"],
  ];
  const states: Record<string, HassState> = {};
  const entities: NonNullable<HassObject["entities"]> = {};
  for (const [id, device, tk, state, attributes = {}] of defs) {
    states[id] = { entity_id: id, state, attributes };
    entities[id] = { entity_id: id, platform: "bambulab", translation_key: tk, device_id: device };
  }
  const calls: unknown[] = [];
  return {
    states,
    entities,
    devices: {
      [DEV]: { id: DEV, name: "Bambu lab A1 de Hudson", config_entries: ["entry"] },
      [AMS]: { id: AMS, name: "AMS Lite", config_entries: ["entry"] },
      other: { id: "other", name: "X1C", config_entries: ["entry2"] },
    },
    locale: { language: "pt" },
    calls,
    callService: (domain, service, data) => {
      calls.push([domain, service, data]);
      return Promise.resolve();
    },
  };
}

interface CardEl extends HTMLElement {
  setConfig(c: BambuCardConfig): void;
  hass: HassObject;
  updateComplete: Promise<boolean>;
}

async function mount(opts: Opts = {}, config: Partial<BambuCardConfig> = {}): Promise<CardEl> {
  const el = document.createElement(CARD_NAME) as CardEl;
  el.setConfig({ type: `custom:${CARD_NAME}`, device: DEV, ...config });
  el.hass = mockHass(opts);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}
const $ = (el: CardEl, sel: string) => el.shadowRoot!.querySelector(sel);
const $$ = (el: CardEl, sel: string) => [...el.shadowRoot!.querySelectorAll(sel)] as HTMLElement[];

describe("resolution and state", () => {
  it("finds the printer and AMS entities by translation_key, trays in slot order", () => {
    const e = resolveEntities(mockHass(), { type: "x", device: DEV });
    expect(e.print_status).toBe("sensor.a1_status_da_impressao");
    expect(e.nozzle_target).toBe("number.a1_alvo_do_bico");
    expect(e.part_fan).toBe("sensor.a1_ventoinha_da_peca");
    expect(e.speed).toBe("select.a1_perfil_de_velocidade");
    expect([e.tray_1, e.tray_2, e.tray_3, e.tray_4]).toEqual([
      "sensor.a1_ams_lite_bandeja_1",
      "sensor.a1_ams_lite_bandeja_2",
      "sensor.a1_ams_lite_bandeja_3",
      "sensor.a1_ams_lite_bandeja_4",
    ]);
    expect(resolveEntities(mockHass(), { type: "x", device: DEV, entities: { cover: "image.x" } }).cover).toBe("image.x");
  });

  it("maps the print status to the card states", () => {
    const st = (o: Opts) => computeState(mockHass(o), resolveEntities(mockHass(o), { type: "x", device: DEV }));
    expect(st({})).toBe("printing");
    expect(st({ status: "prepare" })).toBe("preparing");
    expect(st({ status: "pause" })).toBe("paused");
    expect(st({ status: "finish" })).toBe("finished");
    expect(st({ status: "failed" })).toBe("failed");
    expect(st({ status: "idle" })).toBe("idle");
    expect(st({ error: "on" })).toBe("error");
    expect(st({ online: "off" })).toBe("offline");
    expect(st({ status: "unavailable" })).toBe("unavailable");
  });

  it("normalises trays from both integrations", () => {
    const greg = parseTray({
      entity_id: "sensor.t",
      state: "Bambu PLA Matte",
      attributes: { color: "#FF6A13FF", type: "PLA", remain: -1, empty: false, active: true, name: "Bambu PLA Matte" },
    });
    expect(greg).toMatchObject({ empty: false, color: "#FF6A13", type: "PLA", remain: null, active: true });
    expect(parseTray({ entity_id: "e", state: "Empty", attributes: { color: "#00000000", type: "Empty", empty: true, remain: -1 } }).empty).toBe(true);
    expect(parseTray({ entity_id: "e", state: "empty", attributes: { color: null, remain: null } })).toMatchObject({ empty: true, remain: null });
    expect(parseTray({ entity_id: "e", state: "PETG", attributes: { color: "000000FF", type: "PETG", remain: 0 } }).remain).toBe(0);
  });
});

describe("remain override", () => {
  it("uses the estimate only when it is a number", () => {
    const tray = parseTray({ entity_id: "e", state: "PLA", attributes: { type: "PLA", remain: 100 } });
    expect(withRemain(tray, { entity_id: "n", state: "83.299", attributes: {} })).toMatchObject({ remain: 83, remain_entity_id: "n" });
    expect(withRemain(tray, { entity_id: "n", state: "unavailable", attributes: {} }).remain).toBe(100);
    expect(withRemain(tray).remain).toBe(100);
    expect(withRemain(tray, { entity_id: "n", state: "150", attributes: {} }).remain).toBe(100);
  });
});

describe("rendering", () => {
  it("shows the job, the AMS slots and the temperatures", async () => {
    const el = await mount();
    expect($(el, ".hero")!.classList.contains("printing")).toBe(true);
    expect($(el, ".photo.printer img")).not.toBeNull();
    expect($(el, ".photo.spools img")).not.toBeNull();
    expect($(el, ".pill.nozzle")!.textContent).toContain("220°");
    expect($(el, ".status")!.textContent).toContain("Imprimindo");
    expect($(el, ".job-name")!.textContent).toBe("Benchy");
    expect($$(el, ".spool-tint").length).toBe(0);
    expect($(el, ".tubes path")).not.toBeNull();
    expect($(el, ".job-meta")!.textContent).toContain("Camada 12/240");
    expect($(el, ".job-meta")!.textContent).toContain("faltam 1 h 15 min");
    const chips = $$(el, ".slot-chip").map((c) => c.textContent!.replace(/\s+/g, " ").trim());
    expect(chips).toEqual(["PLA 80%", "PETG 45%", "Vazio —", "PLA —"]);
    expect($(el, ".slot-chip.active")!.textContent).toContain("PLA");
    expect($$(el, ".stats-value").map((s) => s.textContent!.trim())).toEqual(["220°", "60°", "Padrão"]);
    expect($(el, ".stats-subtitle")!.textContent).toBe("Bico · alvo 220°");
  });

  it("pauses, asks before stopping, steps the targets and changes the speed", async () => {
    const el = await mount();
    const calls = (el.hass as unknown as { calls: unknown[] }).calls;
    const [pause, stop] = $$(el, ".toolbar .text-button");
    pause.click();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    stop.click();
    expect(confirm).toHaveBeenCalled();
    confirm.mockRestore();
    $$(el, ".step")[1].click(); // nozzle +
    $$(el, ".step")[2].click(); // bed -
    const select = $(el, ".speed select") as HTMLSelectElement;
    select.value = "sport";
    select.dispatchEvent(new Event("change"));
    expect(calls).toEqual([
      ["button", "press", { entity_id: "button.a1_pausar" }],
      ["number", "set_value", { entity_id: "number.a1_alvo_do_bico", value: 225 }],
      ["number", "set_value", { entity_id: "number.a1_alvo_da_mesa", value: 55 }],
      ["select", "select_option", { entity_id: "select.a1_perfil_de_velocidade", option: "sport" }],
    ]);
  });

  it("offers resume when paused and shortcuts / cooldown when idle", async () => {
    const paused = await mount({ status: "pause" });
    expect($(paused, ".toolbar .text-button")!.textContent).toContain("Retomar");
    const idle = await mount({ status: "idle", light: "on" }, {
      shortcuts: [{ name: "PLA", icon: "mdi:fire", service: "script.bambu_a1_pre_aquecer_pla" }],
    });
    expect($(idle, ".job")).toBeNull();
    ($(idle, ".toolbar .text-button") as HTMLElement).click();
    $$(idle, ".toolbar ha-icon-button")[1].click(); // light
    expect((idle.hass as unknown as { calls: unknown[] }).calls).toEqual([
      ["script", "bambu_a1_pre_aquecer_pla", undefined],
      ["light", "turn_off", { entity_id: "light.a1_luz" }],
    ]);
  });

  it("dims and hides the toolbar when offline", async () => {
    const el = await mount({ online: "off" });
    expect($(el, ".status")!.textContent).toContain("Desligada");
    expect($(el, ".toolbar")).toBeNull();
    expect($(el, ".ams")).toBeNull();
  });
});


describe("Spoolman assignments", () => {
  const ids = [1, 2, 3, 4].map(i => `select.ams_slot_${i}_spool`);
  const resultId = "sensor.ams_assignment_result";
  function assignmentHass(status = "idle", selected = "41") {
    const hass = mockHass({ status });
    ids.forEach((id, i) => {
      hass.states[id] = { entity_id: id, state: i === 0 ? selected : "0", attributes: { options: ["0", "41", "42"] } };
    });
    hass.states["sensor.spoolman_spool_41"] = {
      entity_id: "sensor.spoolman_spool_41", state: "750",
      attributes: { id: 41, filament_id: 1, filament_name: "Olive PLA", remaining_weight: 750 }
    };
    return hass;
  }
  it("renders the four physical slots, sends selection, and waits for HA state", async () => {
    const el = await mount({ status: "idle" }, { language: "en", spool_assignment_entities: ids, spool_assignment_result_entity: resultId });
    const hass = assignmentHass();
    el.hass = hass;
    await el.updateComplete;
    const selects = $$(el, ".assignment-slot select") as HTMLSelectElement[];
    expect(selects.map(s => s.getAttribute("aria-label"))).toEqual([1, 3, 2, 4].map(i => `Slot ${i} · Spoolman · AMS`));
    expect(selects[0].selectedOptions[0].textContent).toBe("#41 · Olive PLA");
    selects[0].value = "42";
    selects[0].dispatchEvent(new Event("change"));
    expect(hass.calls).toContainEqual(["select", "select_option", { entity_id: ids[0], option: "42" }]);
    expect(selects[0].value).toBe("41");
    el.hass = { ...hass, states: { ...hass.states, [ids[0]]: { ...hass.states[ids[0]], state: "42" } } };
    await el.updateComplete;
    expect(selects[0].value).toBe("42");
  });
  const rejected = (sequence: number, error = "Already assigned"): HassState => ({
    entity_id: resultId, state: "Rejected", attributes: { ok: false, slot: 1, spool_id: 42, error, sequence },
  });
  const config = { language: "en", spool_assignment_entities: ids, spool_assignment_result_entity: resultId };
  const selects = (el: CardEl) => $$(el, ".assignment-slot select") as HTMLSelectElement[];
  async function show(hass: HassObject) {
    const el = await mount({}, config);
    el.hass = hass;
    await el.updateComplete;
    return el;
  }
  async function choose(el: CardEl, value: string) {
    selects(el)[0].value = value;
    selects(el)[0].dispatchEvent(new Event("change"));
    await el.updateComplete;
  }
  async function update(el: CardEl, id: string, next: HassState) {
    el.hass = { ...el.hass, states: { ...el.hass.states, [id]: next } };
    await el.updateComplete;
  }
  afterEach(() => vi.useRealTimers());

  it.each(["running", "pause", "prepare", "offline", "unavailable"])("locks while %s", async (status) => {
    const el = await show(assignmentHass(status));
    expect(selects(el).every((s) => s.disabled)).toBe(true);
  });

  it("does not show a rejection left over from an earlier request", async () => {
    const hass = assignmentHass();
    hass.states[resultId] = rejected(1);
    expect($(await show(hass), ".assignment-error")).toBeNull();
  });

  it("waits, then shows the bot's rejection for this request only", async () => {
    const hass = assignmentHass();
    hass.states[resultId] = rejected(1, "old");
    const el = await show(hass);
    await choose(el, "42");
    expect(selects(el).every((s) => s.disabled)).toBe(true);
    expect(selects(el)[0].title).toContain("Waiting");
    expect(selects(el)[0].value).toBe("41");
    await update(el, resultId, rejected(2));
    expect($(el, ".assignment-error")?.textContent).toContain("Already assigned");
    expect(selects(el)[0].disabled).toBe(false);
    expect(selects(el)[0].value).toBe("41");
  });

  it("reports a missing answer and a failed service call", async () => {
    const hass = assignmentHass();
    const el = await show(hass);
    vi.useFakeTimers();
    await choose(el, "42");
    vi.advanceTimersByTime(ASSIGN_TIMEOUT_MS);
    await el.updateComplete;
    expect($(el, ".assignment-error")?.textContent).toContain("No confirmation");
    vi.useRealTimers();
    el.hass = { ...hass, callService: () => Promise.reject(new Error("private detail")) };
    await el.updateComplete;
    await choose(el, "42");
    await el.updateComplete;
    expect($(el, ".assignment-error")?.textContent).toContain("failed");
    expect($(el, ".assignment-error")?.textContent).not.toContain("private detail");
    expect(selects(el)[0].value).toBe("41");
  });

  it("keeps the selection correct when the option list changes", async () => {
    const el = await show(assignmentHass());
    const entity = el.hass.states[ids[0]];
    await update(el, ids[0], { ...entity, state: "42", attributes: { options: ["0", "7", "41", "42"] } });
    expect(selects(el)[0].value).toBe("42");
    await update(el, ids[0], { ...entity, state: "unavailable" });
    expect(selects(el)[0].value).toBe("");
    expect(selects(el)[0].disabled).toBe(true);
  });

  it("is one coloured button per slot with a short, numerically sorted list", async () => {
    const hass = assignmentHass();
    const ent = hass.states[ids[0]];
    hass.states[ids[0]] = { ...ent, attributes: { options: ["0", "100", "9", "41", "42"] } };
    const el = await show(hass);
    expect([...selects(el)[0].options].map((o) => o.value)).toEqual(["0", "9", "41", "42", "100"]);
    expect($(el, ".assignment-detail")).toBeNull();
    const button = () => $(el, ".spool-button") as HTMLElement;
    expect(button().classList.contains("no-color")).toBe(true);
    expect(selects(el)[0].title).toBe("#41 · Olive PLA · 750 g");
    const spool = el.hass.states["sensor.spoolman_spool_41"];
    await update(el, spool.entity_id, { ...spool, attributes: { ...spool.attributes, filament_color_hex: "FFEB3B", remaining_weight: 612.4 } });
    expect(button().style.getPropertyValue("--spool-color")).toBe("#ffeb3b");
    expect(button().style.getPropertyValue("--spool-text")).toBe("#000");
    expect(selects(el)[0].title).toContain("612 g");
    await update(el, spool.entity_id, { ...spool, attributes: { ...spool.attributes, filament_multi_color_hexes: "1A1A1A,FFFFFF" } });
    expect(button().style.getPropertyValue("--spool-text")).toBe("#fff");
    await update(el, spool.entity_id, { ...spool, attributes: { ...spool.attributes, filament_color_hex: "red;x:y" } });
    expect(button().classList.contains("no-color")).toBe(true);
    expect($(el, ".assignment-grid")?.getAttribute("dir")).toBe("ltr");
  });

  it("reserves grid rows for the section so the next card does not cover it", async () => {
    const plain = await mount();
    const withSpools = await mount({}, config);
    const compact = await mount({}, { ...config, compact_view: true });
    const hidden = await mount({}, { ...config, show_ams: false });
    const rows = (el: CardEl) => (el as unknown as { getGridOptions(): { rows: number; min_rows: number } }).getGridOptions();
    expect(rows(plain)).toMatchObject({ rows: 9, min_rows: 6 });
    expect(rows(withSpools)).toMatchObject({ rows: 12, min_rows: 9 });
    expect(rows(compact)).toMatchObject({ rows: 7, min_rows: 6 });
    expect(rows(hidden).rows).toBe(9);
  });

  it("is absent without configuration and rejects invalid configuration", async () => {
    expect($(await mount(), ".spool-assignments")).toBeNull();
    for (const bad of [{ spool_assignment_entities: ids.slice(1) }, { spool_assignment_entities: [ids[0], ids[0], ids[1], ids[2]] },
      { spool_assignment_result_entity: "switch.x" }]) {
      const el = document.createElement(CARD_NAME) as CardEl;
      expect(() => el.setConfig({ type: "x", ...bad })).toThrow();
    }
  });

  it("does not throw when the original card already registered the element", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const count = window.customCards?.length;
    vi.resetModules();
    await import("../src/bambu-a1-card");
    expect(error).toHaveBeenCalledWith(expect.stringContaining("already registered"));
    expect(window.customCards?.length).toBe(count);
    error.mockRestore();
  });
});
