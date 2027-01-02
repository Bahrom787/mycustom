import { fileURLToPath } from 'node:url';

import { emitCss } from './emit-css';
import { emitSwift } from './emit-swift';

export interface GeneratedFile {
  /** Absolute path of the committed file. */
  path: string;
  render: () => string;
}

const fromPackageRoot = (relative: string) =>
  fileURLToPath(new URL(`../${relative}`, import.meta.url));

/** Files derived from `tokens.ts`. They are committed so that iOS builds do not need Node. */
export const generatedFiles: readonly GeneratedFile[] = [
  { path: fromPackageRoot('tokens.css'), render: emitCss },
  {
    path: fromPackageRoot('../../apps/ios/AetherKit/Sources/AetherDesign/Tokens.generated.swift'),
    render: emitSwift,
  },
];
