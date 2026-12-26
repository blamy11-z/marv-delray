import { stand } from "./suit.js";
import { GUESTS } from "./stage.js";
const j = stand(document.querySelector(".suit"), { guests: GUESTS, high: 30, spread: 340, label: "An empty jacket without a single sequin" }); j.set(3800, true); j.redraw();
