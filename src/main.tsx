import { render } from "preact";
import "./ui/tokens.css";
import "./ui/base.css";
import { App } from "./app";
import { appConfig, applyRuntimeBranding } from "./core/config";

applyRuntimeBranding(appConfig);

const root = document.getElementById("app");
if (root) {
  render(<App />, root);
}
