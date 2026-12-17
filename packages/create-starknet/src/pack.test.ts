import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

import packageJson from "../package.json";

it("packs a CLI built with the bumped package version", () => {
  const packageDir = fileURLToPath(new URL("../", import.meta.url));
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "create-starknet-pack-"));
  const packDir = path.join(tempDir, "packed");
  const manifestPath = path.join(tempDir, "package.json");
  const { name, version, description, bin, type, scripts, files, dependencies } = packageJson;
  const manifest = { name, version, description, bin, type, scripts, files, dependencies };
  const bumpedVersion = "99.0.0";
  const options = { cwd: tempDir, encoding: "utf8", timeout: 20_000 } as const;

  try {
    fs.cpSync(path.join(packageDir, "src"), path.join(tempDir, "src"), { recursive: true });
    fs.copyFileSync(path.join(packageDir, "tsconfig.json"), path.join(tempDir, "tsconfig.json"));
    fs.copyFileSync(path.join(packageDir, "tsup.config.ts"), path.join(tempDir, "tsup.config.ts"));
    fs.symlinkSync(path.join(packageDir, "node_modules"), path.join(tempDir, "node_modules"), "junction");
    fs.mkdirSync(packDir);
    fs.writeFileSync(manifestPath, JSON.stringify(manifest));
    execFileSync("pnpm", ["run", "build"], options);
    expect(execFileSync(process.execPath, [bin["create-starknet"], "--version"], options).trim()).toBe(version);

    fs.writeFileSync(manifestPath, JSON.stringify({ ...manifest, version: bumpedVersion }));
    execFileSync("pnpm", ["pack", "--pack-destination", packDir], options);
    const [tarball] = fs.readdirSync(packDir);
    execFileSync("tar", ["-xzf", tarball], { ...options, cwd: packDir });

    const packedCli = path.join(packDir, "package", bin["create-starknet"]);
    expect(execFileSync(process.execPath, [packedCli, "--version"], options).trim()).toBe(bumpedVersion);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}, 30_000);
