/** Lo que se escribe al resolver una factura en revisión, sin Vue. */
export interface EdicionDeResolucion {
  motivo: string;
  archivo: { name: string; size: number } | null;
}

export const resolucionVacia = (): EdicionDeResolucion => ({ motivo: '', archivo: null });

const MAXIMO_DEL_XML = 1024 * 1024;
const MAXIMO_DE_LA_CONSTANCIA = 5 * 1024 * 1024;
export const TIPOS_DE_CONSTANCIA = '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp';

/** El archivo que acompaña la respuesta: el XML de una factura o la constancia de una anulación. */
export type Adjunto = 'xml' | 'constancia';

export function problemaDeLaConstancia(archivo: EdicionDeResolucion['archivo']): string | null {
  if (!archivo) return 'Elija la constancia de la anulación (PDF o foto).';
  if (!/\.(pdf|jpe?g|png|webp)$/i.test(archivo.name)) return 'La constancia debe ser un PDF o una foto.';
  return archivo.size > MAXIMO_DE_LA_CONSTANCIA ? 'La constancia pesa más de 5 MB.' : null;
}

export function problemaDelXml(archivo: EdicionDeResolucion['archivo']): string | null {
  if (!archivo) return 'Elija el archivo XML de la factura.';
  if (!archivo.name.toLowerCase().endsWith('.xml')) return 'Ese archivo no es un XML.';
  return archivo.size > MAXIMO_DEL_XML ? 'El XML pesa más de 1 MB.' : null;
}

/** El motivo que viaja: obligatorio si quien resuelve es quien lo pidió. */
export function problemaDelMotivo(motivo: string, obligatorio: boolean, hizo = 'la facturó usted'): string | null {
  const escrito = motivo.trim();
  if (!escrito) return obligatorio ? `Escriba el motivo: ${hizo}.` : null;
  return escrito.length < 5 ? 'Explique un poco más.' : null;
}

export function problemasDeLaResolucion(
  { motivo, archivo }: EdicionDeResolucion,
  { obligatorio, adjunto, anulacion }: { obligatorio: boolean; adjunto?: Adjunto | null; anulacion?: boolean },
): Record<string, string> {
  const delMotivo = problemaDelMotivo(motivo, obligatorio, anulacion ? 'usted pidió la anulación' : undefined);
  const delXml = adjunto === 'xml' ? problemaDelXml(archivo) : null;
  const deLaConstancia = adjunto === 'constancia' ? problemaDeLaConstancia(archivo) : null;
  return {
    ...(delMotivo && { motivo: delMotivo }),
    ...(delXml && { xml: delXml }),
    ...(deLaConstancia && { constancia: deLaConstancia }),
  };
}

export function enBase64(bytes: ArrayBuffer): string {
  let binario = '';
  for (const byte of new Uint8Array(bytes)) binario += String.fromCharCode(byte);
  return btoa(binario);
}

/** Desde cuándo se puede decir «no salió»; `null` si ya se puede. */
export const esperaParaReenviar = (desde: string | null, ahora: Date): string | null =>
  desde && new Date(desde) > ahora ? desde : null;
