import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { ConceptoEnEdicion } from '../puestos/edicion-de-puesto';
import type { DatosDeCondicion } from '../../servicios/trabajadores.api';

/** El número escrito sin comas de miles; vacío es `null`. Una coma mal puesta queda y el servidor la rechaza. */
export const decimalONulo = (texto: string | null | undefined): string | null => textoONulo(sinMiles(texto ?? ''));

/** ¿Es el mismo número? Vacío y vacío son iguales; «4000» y «4000.00» también. */
export function mismoNumero(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = decimalONulo(a);
  const y = decimalONulo(b);
  if (x === null || y === null) return x === y;
  return Number(x) === Number(y);
}

/** La lista de conceptos que se manda, con su fecha de consentimiento si la tenían. */
export const conceptosAEnviar = (conceptos: ConceptoEnEdicion[]): NonNullable<DatosDeCondicion['conceptos']> =>
  conceptos.map((concepto) => ({
    conceptoId: concepto.conceptoId,
    valor: decimalONulo(concepto.valor),
    cantidad: decimalONulo(concepto.cantidad),
    consentimientoEn: textoONulo(concepto.consentimientoEn),
  }));
