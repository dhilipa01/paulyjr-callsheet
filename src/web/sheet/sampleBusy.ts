import { parseSheet, type Sheet } from "../../core/schema";
import { sampleSheet } from "./sample";

// A layout test fixture, not real data. The real sample has a single scene, which cannot show
// which schedule layout scans faster, so this adds a plausible busy day. Every name is invented.
const sheet = structuredClone(sampleSheet);
const { doc } = sheet;

doc.locations.push({ id: "loc2", name: "Mock Villa, Kochi" });

doc.talent.push({
  id: "t-mira",
  name: "Mira Test",
  character: "Meera",
  status: "W",
  pickup: { k: "t", m: 480 },
  call: { k: "t", m: 540 },
  set: { k: "t", m: 600 },
});
sheet.private["t-mira"] = { phone: "+91 90000 00018", email: "mira@mock.test" };

const at = (m: number) => ({ k: "t" as const, m });

doc.scenes.push(
  { id: "b-bf", kind: "note", desc: "Breakfast", call: at(465), castIds: [] },
  {
    id: "b-s12",
    kind: "scene",
    no: "12",
    desc: "INT. JUSTIN'S HOUSE, KITCHEN. Joel teases Justin about the tiffin.",
    dn: "D",
    call: at(600),
    castIds: ["t-justin", "t-mira"],
    locationId: "loc2",
  },
  {
    id: "b-s14",
    kind: "scene",
    no: "14",
    desc: "EXT. JUSTIN'S HOUSE, GATE. Meera waits while Justin hunts for his keys.",
    dn: "D",
    call: at(675),
    castIds: ["t-justin", "t-mira"],
    locationId: "loc2",
  },
  {
    id: "b-s22",
    kind: "scene",
    no: "22",
    desc: "INT. CHURCH, NAVE. Ashley lights a candle and finds the old letter.",
    dn: "D",
    call: at(840),
    castIds: ["t-ashley"],
    locationId: "loc1",
  },
  {
    id: "b-mv",
    kind: "move",
    desc: "Company move to the church courtyard",
    call: at(930),
    castIds: [],
  },
  {
    id: "b-s31a",
    kind: "scene",
    no: "31A",
    desc: "EXT. CHURCH COURTYARD. Justin waits by the red Ikon as the light fades.",
    dn: "D",
    call: at(990),
    castIds: ["t-justin"],
    locationId: "loc1",
  },
  {
    id: "b-s40",
    kind: "scene",
    no: "40",
    desc: "EXT. ROAD TO THE STATION. Justin drives home alone, rain on the windscreen.",
    dn: "N",
    call: at(1200),
    castIds: ["t-justin", "t-ashley"],
    locationId: "loc1",
  },
  {
    id: "b-s41",
    kind: "scene",
    no: "41",
    desc: "INT. JUSTIN'S HOUSE, HALLWAY. Justin lets himself in quietly.",
    dn: "N",
    call: at(1500),
    castIds: ["t-justin"],
    locationId: "loc2",
  },
);

const result = parseSheet(sheet);
if (!result.ok)
  throw new Error("The busy sample sheet no longer matches the schema");

export const busySheet: Sheet = result.data;
