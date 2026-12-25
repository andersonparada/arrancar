/**
 * El valor como JSON, sin UUID ni fechas con hora: ambos traen cifras al azar que coincidirían con el monto buscado.
 */
export function sinIdentificadores(valor: unknown): string {
  return JSON.stringify(valor)
    .replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi, '')
    .replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z?/g, '');
}
