import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { TipoDeInventario } from './tipos-de-inventario.js';

/** Lo que el aviso necesita de un renglón: el artículo, su costo total y la cantidad como se escribió. */
export interface RenglonParaElUmbral {
  articuloNombre: string;
  tipoDeInventario: TipoDeInventario;
  /** Centavos. */
  costoTotal: bigint;
  /** Diezmilésimas de la unidad en que se escribió; nula o cero no se puede dividir y no avisa. */
  cantidadEscrita: bigint | null;
}

/** Solo los repuestos y los suministros pueden ser un bien de uso disfrazado de inventario (NIIF 17.5). */
const TIPOS_QUE_AVISAN: readonly TipoDeInventario[] = ['repuestos', 'suministros'];

/** Si un artículo de ese tipo puede ser un bien de uso: solo entonces vale la pena preguntar el umbral. */
export const puedeSerBienDeUso = (tipo: TipoDeInventario): boolean => TIPOS_QUE_AVISAN.includes(tipo);

const DIEZMIL = 10_000n;

/** El costo por unidad en centavos, redondeado al centavo más cercano. */
function costoUnitarioEnCentavos(costoTotal: bigint, cantidad: bigint): bigint {
  return (costoTotal * DIEZMIL * 2n + cantidad) / (cantidad * 2n);
}

/**
 * El aviso «¿es un bien de uso?» de un renglón (AFI-9, `diseno-inventarios.md` §4.3): si el artículo es de tipo
 * `repuestos` o `suministros` y su costo por unidad (monto ÷ cantidad, en la unidad en que se escribió) pasa del umbral de
 * capitalización de Activos fijos, avisa que quizá deba registrarse allá. Solo aviso, nunca bloqueo. Sin umbral (`null`
 * o cero) no avisa.
 */
export function avisoDeUmbral(renglon: RenglonParaElUmbral, umbralCentavos: number | null): string | null {
  const { cantidadEscrita, costoTotal } = renglon;
  if (!umbralCentavos || umbralCentavos <= 0 || !puedeSerBienDeUso(renglon.tipoDeInventario)) return null;
  if (!cantidadEscrita || cantidadEscrita <= 0n) return null;
  if (costoTotal * DIEZMIL <= BigInt(umbralCentavos) * cantidadEscrita) return null;
  const porUnidad = deCentavos(Number(costoUnitarioEnCentavos(costoTotal, cantidadEscrita)));
  return (
    `«${renglon.articuloNombre}» cuesta Q ${porUnidad} por unidad, más que el mínimo para activos fijos ` +
    '(Q ' +
    deCentavos(umbralCentavos) +
    '). Si es un bien que se usa más de un año (equipo de reserva, repuesto importante), descarte la línea y regístrela en Activos fijos (NIIF 17.5).'
  );
}

/** Los avisos de varios renglones, sin repetir el de un mismo artículo. */
export function avisosDeUmbral(renglones: readonly RenglonParaElUmbral[], umbralCentavos: number | null): string[] {
  const avisos = renglones.map((renglon) => avisoDeUmbral(renglon, umbralCentavos));
  return [...new Set(avisos.filter((aviso): aviso is string => aviso !== null))];
}
