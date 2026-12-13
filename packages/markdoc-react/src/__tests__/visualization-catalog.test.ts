// @vitest-environment node
import {describe,it,expect} from 'vitest'
import {readFileSync} from 'node:fs'
import {validateDocumentVisualizations} from '../server'
describe('catalog',()=>{it('validates the public sample',()=>expect(validateDocumentVisualizations(readFileSync('src/test/fixtures/sample-visualizations.md','utf8'))).toEqual([]))})
