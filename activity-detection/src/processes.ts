import { execFile } from "node:child_process";
import { promisify } from "node:util";

import type { ProcessInfo } from "./types.js";

const execFileAsync = promisify(execFile);

export async function collectRunningProcesses(platform: NodeJS.Platform = process.platform): Promise<ProcessInfo[]> {
  switch (platform) {
    case "win32":
      return collectWindowsProcesses();
    case "darwin":
    case "linux":
      return collectPosixProcesses();
    default:
      throw new Error(`Unsupported process collection platform: ${platform}`);
  }
}

async function collectPosixProcesses(): Promise<ProcessInfo[]> {
  const { stdout } = await execFileAsync("ps", ["-axo", "pid=,comm=,args="], {
    maxBuffer: 10 * 1024 * 1024,
  });

  return stdout
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map(parsePosixProcessLine)
    .filter((processInfo): processInfo is ProcessInfo => processInfo !== undefined);
}

function parsePosixProcessLine(line: string): ProcessInfo | undefined {
  const match = /^(\d+)\s+(\S+)\s*(.*)$/.exec(line);
  if (!match) return undefined;

  const [, pidText, command, args = ""] = match;
  const pid = Number(pidText);
  if (!Number.isInteger(pid)) return undefined;

  return {
    pid,
    name: basename(command),
    executablePath: command,
    commandLine: args || command,
  };
}

async function collectWindowsProcesses(): Promise<ProcessInfo[]> {
  const command = [
    "Get-CimInstance Win32_Process |",
    "Select-Object ProcessId,Name,ExecutablePath,CommandLine |",
    "ConvertTo-Json -Compress",
  ].join(" ");

  const { stdout } = await execFileAsync("powershell.exe", ["-NoProfile", "-Command", command], {
    maxBuffer: 10 * 1024 * 1024,
  });

  if (!stdout.trim()) return [];

  const json = JSON.parse(stdout) as WindowsProcessRecord | WindowsProcessRecord[];
  const records = Array.isArray(json) ? json : [json];

  return records
    .map((record) => ({
      pid: Number(record.ProcessId),
      name: record.Name ?? basename(record.ExecutablePath ?? ""),
      executablePath: record.ExecutablePath ?? undefined,
      commandLine: record.CommandLine ?? undefined,
    }))
    .filter((processInfo) => Number.isInteger(processInfo.pid) && Boolean(processInfo.name));
}

function basename(path: string): string {
  const parts = path.replace(/\\+/g, "/").split("/");
  return parts[parts.length - 1] || path;
}

interface WindowsProcessRecord {
  ProcessId: number | string;
  Name?: string | null;
  ExecutablePath?: string | null;
  CommandLine?: string | null;
}
