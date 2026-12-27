import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

export function findGh() {
    if (process.env.GH_BIN) return process.env.GH_BIN;
    const localGh = path.join(process.env.HOME ?? "", ".local/bin/gh");
    return existsSync(localGh) ? localGh : "gh";
}

export function ghApi(endpoint) {
    return execFileSync(findGh(), ["api", endpoint], { encoding: "utf8" });
}

export function ghApiJson(endpoint) {
    return JSON.parse(ghApi(endpoint));
}
