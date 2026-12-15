/**
 * profile-folders.ts — the folders a profile run made, by identity (Codex CP1
 * corrective-2 D2 and corrective-3 E2). Moved out of `profile-run.ts` unchanged, to keep
 * that file under the repository's 800-line limit.
 */
import { lstatSync } from 'node:fs';

/** A folder the run made, by identity: replacing it (a link, another folder) changes it. */
export interface FolderId {
  path: string;
  dev: number;
  ino: number;
}

/** The folders a run made, so its later writes can check they are still the same (D2). */
export interface Trust {
  folders: FolderId[];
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
