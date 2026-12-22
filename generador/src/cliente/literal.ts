/** Un texto como literal de TypeScript entre comillas simples: un apóstrofo o una barra no rompen el archivo generado. */
export function literal(texto: string): string {
  const escapado = texto.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, '\\n');
  return `'${escapado}'`;
}
