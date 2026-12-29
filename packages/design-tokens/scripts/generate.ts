import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { generatedFiles } from '../src/outputs';

for (const file of generatedFiles) {
  mkdirSync(dirname(file.path), { recursive: true });
  writeFileSync(file.path, file.render());
  console.log(`wrote ${file.path}`);
}
