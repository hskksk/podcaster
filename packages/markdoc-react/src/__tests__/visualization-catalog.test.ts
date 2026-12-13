// @vitest-environment node
import {describe,it,expect} from 'vitest'
import {readFileSync} from 'node:fs'
import {validateDocumentVisualizations} from '../server'
describe('catalog',()=>{it('validates the public sample',()=>expect(validateDocumentVisualizations(readFileSync(new URL('../test/fixtures/sample-visualizations.md',import.meta.url),'utf8'))).toEqual([]))})
