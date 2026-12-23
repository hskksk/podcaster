/** Type-only shim so `tsc` does not pull UniTeX sources from node_modules. */
export function parse(_input: string): string {
  return '';
}