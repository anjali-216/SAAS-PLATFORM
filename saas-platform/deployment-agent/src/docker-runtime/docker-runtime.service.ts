import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AgentConfig } from '../config/configuration';
import { RunResult, runCommand } from './docker-runner';

export interface ContainerState {
  name: string;
  service: string;
  state: string;   // running | exited | restarting | dead | paused | created
  health: string;  // healthy | unhealthy | starting | ''
  exitCode: number;
}

@Injectable()
export class DockerRuntimeService implements OnModuleInit {
  private readonly logger = new Logger(DockerRuntimeService.name);
  private readonly executable: string;
  private readonly baseArgs: string[];

  constructor(private readonly config: ConfigService<AgentConfig, true>) {
    const cmd = this.config.get('dockerComposeCommand', { infer: true });
    const parts = cmd.split(' ');
    this.executable = parts[0];
    this.baseArgs = parts.slice(1);
  }

  async onModuleInit(): Promise<void> {
    try {
      await runCommand('docker', ['version', '--format', '{{.Server.Version}}']);
      this.logger.log('Docker socket accessible — runtime ready');
    } catch {
      this.logger.warn('Docker socket not accessible — deployments will fail until fixed');
    }
  }

  /** Pull an image from the registry. Returns true if available (pulled or cached). */
  async pullImage(image: string, tag: string): Promise<boolean> {
    const ref = `${image}:${tag}`;
    this.logger.log(`Pulling ${ref}`);
    try {
      await runCommand('docker', ['pull', ref], { timeoutMs: 300_000 });
      return true;
    } catch {
      // Pull failed — check local cache before giving up
      this.logger.warn(`Pull failed for ${ref} — checking local cache`);
      const { stdout } = await runCommand('docker', ['images', '-q', ref]);
      const available = stdout.trim().length > 0;
      if (!available) this.logger.error(`Image ${ref} not available locally or remotely`);
      return available;
    }
  }

  /** Run docker compose up -d for the given instance workspace. */
  async composeUp(workspacePath: string, projectName: string): Promise<RunResult> {
    this.logger.log(`compose up — project: ${projectName}`);
    return runCommand(
      this.executable,
      [...this.baseArgs, '-p', projectName, 'up', '-d', '--remove-orphans'],
      { cwd: workspacePath, timeoutMs: 180_000 },
    );
  }

  /** Run docker compose down for the given instance workspace. */
  async composeDown(workspacePath: string, projectName: string): Promise<RunResult> {
    this.logger.log(`compose down — project: ${projectName}`);
    return runCommand(
      this.executable,
      [...this.baseArgs, '-p', projectName, 'down', '--remove-orphans'],
      { cwd: workspacePath, timeoutMs: 120_000 },
    );
  }

  /** Run docker compose restart for the given instance workspace. */
  async composeRestart(workspacePath: string, projectName: string): Promise<RunResult> {
    this.logger.log(`compose restart — project: ${projectName}`);
    return runCommand(
      this.executable,
      [...this.baseArgs, '-p', projectName, 'restart'],
      { cwd: workspacePath, timeoutMs: 120_000 },
    );
  }

  /** Inspect running container states via docker compose ps --format json. */
  async composePs(workspacePath: string, projectName: string): Promise<ContainerState[]> {
    try {
      const { stdout } = await runCommand(
        this.executable,
        [...this.baseArgs, '-p', projectName, 'ps', '--format', 'json'],
        { cwd: workspacePath, timeoutMs: 30_000 },
      );
      return this.parseComposePs(stdout);
    } catch (e) {
      this.logger.warn(`composePs failed: ${e instanceof Error ? e.message : String(e)}`);
      return [];
    }
  }

  private parseComposePs(output: string): ContainerState[] {
    const trimmed = output.trim();
    if (!trimmed) return [];

    // Docker Compose V2 can emit a JSON array or JSONL (one object per line)
    type RawEntry = { Name?: string; Service?: string; State?: string; Health?: string; ExitCode?: number };
    let entries: RawEntry[] = [];

    try {
      const parsed = JSON.parse(trimmed) as RawEntry | RawEntry[];
      entries = Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      // JSONL: one JSON object per line
      try {
        entries = trimmed.split('\n').filter(l => l.trim()).map(line => JSON.parse(line) as RawEntry);
      } catch {
        this.logger.warn('Could not parse docker compose ps output');
        return [];
      }
    }

    return entries.map(e => ({
      name:     e.Name     ?? '',
      service:  e.Service  ?? '',
      state:    (e.State   ?? '').toLowerCase(),
      health:   (e.Health  ?? '').toLowerCase(),
      exitCode: e.ExitCode ?? -1,
    }));
  }
}
