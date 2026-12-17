/**
 * profile-suite-reporter.ts — a Vitest reporter for what the JSON report leaves out: how
 * the run, and then Vitest itself, ended (Codex CP2 review, finding 2).
 *
 * The mutation matrix expects Vitest to exit 1, and much besides a failed assertion does
 * that: an unhandled rejection, an error in a hook, a reporter that throws, and a SIGTERM
 * that arrives once the tests have failed, even after the JSON report is complete. None of
 * them is in that report. So this listens from the start, and writes its record only as
 * the process exits, with everything seen until then. A process killed outright writes
 * none, and no record is a failure too. The file is the one `LC_PROFILE_SUITE_RUN` names.
 */
import { writeFileSync } from 'node:fs';

/** The variable naming the file this writes. */
export const SUITE_RUN_VAR = 'LC_PROFILE_SUITE_RUN';

export interface SuiteRunRecord {
  /** Vitest's own word for how the tests ended; `unfinished` if they never did. */
  reason: string;
  /** Errors outside every test: in no file, in a file's loading, in a hook. */
  errors: string[];
  /** What else went wrong before the process ended: a signal, a late error, a bad close. */
  interruptions: string[];
  /** The code Vitest's own process exited with. */
  exitCode: number;
}

interface Failure {
  message?: string;
}

interface WithErrors {
  errors: () => readonly Failure[];
}

/** The part of Vitest's `TestModule` this reads. */
export interface ReportedModule extends WithErrors {
  moduleId: string;
  children: { allSuites: () => Iterable<WithErrors> };
}

/** The part of Vitest this listens to: some failures reach only its state or its logger. */
export interface ReportedVitest {
  state: { getUnhandledErrors: () => readonly unknown[] };
  logger: {
    error: (...args: unknown[]) => void;
    printError: (error: unknown, options?: { type?: string }) => unknown;
  };
}

/** How Vitest's logger begins a line about its own shutdown going wrong. */
const SHUTDOWN_TROUBLE = /^(error during close|\[vitest-pool\]:)/;

const SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const;

const messageOf = (error: unknown): string =>
  (error as Failure | undefined)?.message ?? String(error);

export default class ProfileSuiteReporter {
  private reason = 'unfinished';
  private errors: string[] = [];
  /** The errors outside tests that the end of the run gave; later ones came too late. */
  private atEnd: readonly unknown[] = [];
  private interruptions: string[] = [];

  onInit(vitest: ReportedVitest): void {
    const file = process.env[SUITE_RUN_VAR];
    if (!file) throw new Error(`${SUITE_RUN_VAR} names no file for the suite's outcome`);
    for (const signal of SIGNALS) process.on(signal, () => this.interrupted(`got ${signal}`));
    process.on('uncaughtExceptionMonitor', (error, origin) =>
      this.interrupted(`${origin}: ${messageOf(error)}`),
    );
    process.on('unhandledRejection', (error) =>
      this.interrupted(`unhandled rejection: ${messageOf(error)}`),
    );
    this.listenToLogger(vitest);
    process.on('exit', (exitCode) => {
      // A worker stopping after the run has ended can still fail; Vitest only notes it.
      for (const error of vitest.state.getUnhandledErrors()) {
        if (!this.atEnd.includes(error)) this.interrupted(`after the run: ${messageOf(error)}`);
      }
      const { reason, errors, interruptions } = this;
      const record: SuiteRunRecord = { reason, errors, interruptions, exitCode };
      writeFileSync(file, JSON.stringify(record, null, 2));
    });
  }

  onTestRunEnd(
    modules: readonly ReportedModule[],
    unhandledErrors: readonly Failure[],
    reason: string,
  ): void {
    this.reason = reason;
    this.atEnd = [...unhandledErrors];
    const inFiles = modules.flatMap((module) =>
      [module, ...module.children.allSuites()]
        .flatMap((part) => part.errors())
        .map((error) => `${module.moduleId}: ${messageOf(error)}`),
    );
    this.errors = [...unhandledErrors.map(messageOf), ...inFiles];
  }

  /** Vitest gave up waiting for its own shutdown. */
  onProcessTimeout(): void {
    this.interrupted('closing timed out');
  }

  private interrupted(what: string): void {
    this.interruptions = [...this.interruptions, what];
  }

  /** A reporter that throws, and a shutdown that fails, reach nothing but Vitest's logger. */
  private listenToLogger({ logger }: ReportedVitest): void {
    const error = logger.error.bind(logger);
    const printError = logger.printError.bind(logger);
    logger.error = (...args) => {
      if (SHUTDOWN_TROUBLE.test(String(args[0]))) {
        this.interrupted(args.map(messageOf).join(': '));
      }
      error(...args);
    };
    logger.printError = (failure, options) => {
      if (options?.type?.startsWith('Unhandled')) {
        this.interrupted(`${options.type}: ${messageOf(failure)}`);
      }
      return printError(failure, options);
    };
  }
}
