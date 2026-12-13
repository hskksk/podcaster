// @vitest-environment node
import {describe,it,expect} from 'vitest'
import {readFileSync} from 'node:fs'
import {validateDocumentVisualizations} from '../server'
describe('authoring validation',()=>{
 it('validates the public demo catalog',()=>{const source=readFileSync(new URL('../../demo/src/sample-visualizations.md',import.meta.url),'utf8');expect(validateDocumentVisualizations(source)).toEqual([])})
 it('rejects malformed live blocks, but not literal Markdoc examples',()=>{const invalid='{% model version="1" alt="bad" %}\n```json\n{}\n```\n{% /model %}';expect(validateDocumentVisualizations(invalid).length).toBeGreaterThan(0);expect(validateDocumentVisualizations('````mdoc\n'+invalid+'\n````')).toEqual([])})
})
