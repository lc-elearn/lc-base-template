/**
 * profile-folders.ts — the folders a profile run made, by identity (Codex CP1
 * corrective-2 D2 and corrective-3 E2). Moved out of `profile-run.ts` unchanged, to keep
 * that file under the repository's 800-line limit.
 */
import { lstatSync, realpathSync } from 'node:fs';

/** A folder the run made, by identity: replacing it (a link, another folder) changes it. */
export interface FolderId {
  path: string;
  dev: number;
  ino: number;
}

/**
 * What a run checks before it changes anything (D2; Codex CP1 corrective-5, finding 1):
 * `anchor` is the staging base and the namespace as the run established them, `folders`
 * the folders it made below them.
 */
export interface Trust {
  anchor: FolderId[];
  folders: FolderId[];
}

/**
 * The message every anchor problem ends with: the run has stopped touching anything. It
 * says recovery MAY be needed, and never asks a person to remove what a newer run or a
 * clean now holds (Codex CP1 corrective-6, low finding 1).
 */
export const LEFT_FOR_RECOVERY =
  'nothing was written, withdrawn or released through it. Recovery may be needed: if the ' +
  'staging folder was moved or redirected, a person puts back or removes the moved tree by ' +
  'hand; a namespace that a newer run or a clean now holds is theirs and is left alone';

/**
 * Records the staging base and the namespace (Codex CP1 corrective-5, finding 1), or the
 * base alone (a clean, corrective-6). Each path is a canonical one resolved once at the
 * start (`namespaceFor`, `cleanNamespace`), so an ordinary alias such as macOS's /var is
 * already behind it; each must still be its own canonical path here. These paths are
 * never resolved again: a later redirect cannot redefine where the staging location is.
 */
export function recordAnchor(...folders: string[]): FolderId[] {
  const anchor = recordFolders(folders);
  const problems = anchorProblems(anchor);
  if (problems.length > 0) throw new Error(problems.join('; '));
  return anchor;
}

/**
 * Why the anchor is no longer the run's staging location: either folder replaced (gone, a
 * link, another folder), or reached through a different canonical path. Moving the whole
 * base keeps every folder below it the same folder by identity, and redirecting a parent
 * of the base keeps even the base's identity: only the canonical path shows those.
 */
export function anchorProblems(anchor: readonly FolderId[]): string[] {
  return anchor.flatMap((folder) => {
    const replaced = replacedFolders([folder]);
    if (replaced.length > 0) return replaced;
    try {
      const real = realpathSync(folder.path);
      if (real === folder.path) return [];
      return [`${folder.path} is now reached as ${real}: the staging location was redirected`];
    } catch (error) {
      return [`${folder.path} cannot be resolved: ${(error as Error).message}`];
    }
  });
}

/** Every reason the run may no longer act: the anchor first, then the folders it made. */
export function trustProblems(trust: Trust): string[] {
  const anchor = anchorProblems(trust.anchor);
  if (anchor.length > 0) return [`${anchor.join('; ')}: ${LEFT_FOR_RECOVERY}`];
  return replacedFolders(trust.folders);
}

export function recordFolders(paths: readonly string[]): FolderId[] {
  return paths.map((folder) => {
    const stat = lstatSync(folder);
    return { path: folder, dev: stat.dev, ino: stat.ino };
  });
}

/**
 * Which of the run's folders are no longer the folders it made (Codex CP1 corrective-2,
 * D2): gone, a link, not a folder, or another folder (device and inode differ). Checked
 * after every child step and before every record, lock update and release, so a step
 * (or anything else) that swaps the variant for a link can never steer a write, a
 * withdrawal or a release outside it.
 */
export function replacedFolders(folders: readonly FolderId[]): string[] {
  return folders.flatMap(({ path: folder, dev, ino }) => {
    try {
      const stat = lstatSync(folder);
      if (!stat.isSymbolicLink() && stat.isDirectory() && stat.dev === dev && stat.ino === ino) {
        return [];
      }
    } catch {
      // gone: replaced too
    }
    return [`${folder} was replaced after the run made it`];
  });
}

/** Throws every reason the run may no longer act (`trustProblems`). */
export function assertTrust(trust: Trust): void {
  const problems = trustProblems(trust);
  if (problems.length > 0) throw new Error(problems.join('; '));
}
