import { readFileSync } from "fs";
import { join } from "path";
import { homedir } from "os";
import type { Config } from "./types/config.js";

const CONFIG_FILE = join(homedir(), ".seo-mcp", "config.json");

/** Returns the env var's value, or undefined when it is unset or empty. */
export function envValue(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function readConfigFile(): Config {
  try {
    return JSON.parse(readFileSync(CONFIG_FILE, "utf8")) as Config;
  } catch {
    return {};
  }
}

/**
 * Loads ~/.seo-mcp/config.json and layers environment variables on top, so the
 * server can be configured entirely through env vars when it runs in a container
 * (e.g. under remote-mcp-manager), where there is no home-directory config file.
 */
export function loadConfig(): Config {
  const config = readConfigFile();

  const gscSite = envValue("GSC_DEFAULT_SITE");
  const bingSite = envValue("BING_DEFAULT_SITE");

  return {
    ...config,
    gsc: { ...config.gsc, ...(gscSite ? { default_site: gscSite } : {}) },
    bing: { ...config.bing, ...(bingSite ? { default_site: bingSite } : {}) },
  };
}
