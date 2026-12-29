/** Lo que se escribe al resolver una factura en revisión, sin Vue. */
export interface EdicionDeResolucion {
  motivo: string;
  archivo: { name: string; size: number } | null;
}

export const resolucionVacia = (): EdicionDeResolucion => ({ motivo: '', archivo: null });

const MAXIMO_DEL_XML = 1024 * 1024;

export function problemaDelXml(archivo: EdicionDeResolucion['archivo']): string | null {
  if (!archivo) return 'Elija el archivo XML de la factura.';
  if (!archivo.name.toLowerCase().endsWith('.xml')) return 'Ese archivo no es un XML.';
  return archivo.size > MAXIMO_DEL_XML ? 'El XML pesa más de 1 MB.' : null;
}

/** El motivo que viaja: obligatorio si quien resuelve es quien facturó. */
export function problemaDelMotivo(motivo: string, obligatorio: boolean): string | null {
  const escrito = motivo.trim();
  if (!escrito) return obligatorio ? 'Escriba el motivo: la facturó usted.' : null;
  return escrito.length < 5 ? 'Explique un poco más.' : null;
}

export function problemasDeLaResolucion(
  { motivo, archivo }: EdicionDeResolucion,
  { obligatorio, conXml }: { obligatorio: boolean; conXml: boolean },
): Record<string, string> {
  const delMotivo = problemaDelMotivo(motivo, obligatorio);
  const delXml = conXml ? problemaDelXml(archivo) : null;
  return { ...(delMotivo && { motivo: delMotivo }), ...(delXml && { xml: delXml }) };
}

export function enBase64(bytes: ArrayBuffer): string {
  let binario = '';
  for (const byte of new Uint8Array(bytes)) binario += String.fromCharCode(byte);
  return btoa(binario);
}

/** Desde cuándo se puede decir «no salió»; `null` si ya se puede. */
export const esperaParaReenviar = (desde: string | null, ahora: Date): string | null =>
  desde && new Date(desde) > ahora ? desde : null;
