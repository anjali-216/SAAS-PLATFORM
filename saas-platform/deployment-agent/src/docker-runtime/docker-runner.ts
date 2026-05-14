import { execFile } from 'child_process';

export interface RunResult {
  stdout: string;
  stderr: string;
}

/**
 * Thin, promise-based wrapper around execFile.
 * Never uses shell string concatenation — args are always a typed array.
 */
export function runCommand(
  executable: string,
  args: string[],
  options: { cwd?: string; timeoutMs?: number } = {},
): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    execFile(
      executable,
      args,
      {
        cwd: options.cwd,
        timeout: options.timeoutMs ?? 120_000,
        maxBuffer: 50 * 1024 * 1024, // 50 MB — covers verbose docker pull output
      },
      (error, stdout, stderr) => {
        if (error) {
          const enriched = new Error(
            `${executable} ${args.join(' ')} → ${error.message}\nstderr: ${stderr}`,
          );
          (enriched as NodeJS.ErrnoException).code = (error as NodeJS.ErrnoException).code;
          reject(enriched);
        } else {
          resolve({ stdout, stderr });
        }
      },
    );
  });
}
