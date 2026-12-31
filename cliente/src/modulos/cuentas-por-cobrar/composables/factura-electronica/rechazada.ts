/** Lo que se escribe para resolver la factura que la SAT rechazó sin pedirla de nuevo al certificador. Sin Vue. */
export interface SustitutaEscrita {
  serie: string;
  numero: string;
  autorizacion: string;
  fechaDeEmision: string;
}

export interface CierreEscrito {
  motivo: string;
  constancia: File | null;
}

export const SUSTITUTA_VACIA: SustitutaEscrita = { serie: '', numero: '', autorizacion: '', fechaDeEmision: '' };

export const AVISO_DEL_CIERRE =
  'La venta queda para siempre sin factura válida y su IVA sigue declarado. Cerrar aquí no quita la obligación de facturar.';

const TAMANO_MAXIMO = 5 * 1024 * 1024;

export function faltanEnLaSustituta(datos: SustitutaEscrita): Record<string, string> {
  return {
    ...(!datos.serie.trim() && { serie: 'Escriba la serie.' }),
    ...(!datos.numero.trim() && { numero: 'Escriba el número.' }),
    ...(!datos.autorizacion.trim() && { autorizacion: 'Escriba el número de autorización.' }),
    ...(!datos.fechaDeEmision && { fechaDeEmision: 'Escriba la fecha de emisión.' }),
  };
}

function problemaDeLaConstancia(archivo: File | null): string | null {
  if (!archivo) return 'Elija la constancia (PDF o foto).';
  if (!/\.(pdf|jpe?g|png|webp)$/i.test(archivo.name)) return 'La constancia debe ser un PDF o una foto.';
  return archivo.size > TAMANO_MAXIMO ? 'La constancia pesa más de 5 MB.' : null;
}

export function faltanEnElCierre({ motivo, constancia }: CierreEscrito): Record<string, string> {
  const deLaConstancia = problemaDeLaConstancia(constancia);
  return {
    ...(!motivo.trim() && { motivo: 'Escriba el motivo.' }),
    ...(deLaConstancia && { constancia: deLaConstancia }),
  };
}

export async function enBase64(archivo: File): Promise<string> {
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  let binario = '';
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario);
}
