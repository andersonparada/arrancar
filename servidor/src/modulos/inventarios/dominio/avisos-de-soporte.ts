import { deCentavosEnteros } from './decimales.js';

/** Los textos de INV-SF (T-1, T-2, T-3 y T-6): ninguno cita artículos de ley. */
export const AVISO_DE_IVA_AL_DEJAR_SIN_SOPORTE =
  'Lo que quedó sin soporte está «Pendiente» de factura. El IVA corresponde al mes en que se descubrió el faltante: consulte a su contador si debe facturarlo y, si ya declaró ese mes, si debe rectificar la declaración.';

export const AVISO_DE_FALTANTE_DE_UN_ANIO_ANTERIOR =
  'El faltante es de un año anterior y quedó sin soporte: no se movió la contabilidad. Revise con su contador si corrige la contabilidad de ese año o rectifica su declaración.';

const AVISO_AL_ANULAR_UNA_CORRECCION =
  'El soporte de este faltante cambió después de la corrección que está anulando, y el faltante es de un año anterior: no se reclasificó la contabilidad. Revíselo con su contador.';

/** T-2; el monto, solo para quien ve los costos (`null` sin ese permiso). */
export const avisoAlAnularCorreccionAntigua = (centavos: bigint | null): string =>
  centavos === null
    ? AVISO_AL_ANULAR_UNA_CORRECCION
    : `${AVISO_AL_ANULAR_UNA_CORRECCION} Monto: Q${deCentavosEnteros(centavos)}.`;

/** T-3: lo que un flete o una rebaja vigentes dejaron en la cuenta donde estaba el faltante. */
export function avisosDeRepartos(repartos: readonly bigint[], verCostos: boolean): string[] {
  const suma = (lista: readonly bigint[]) => lista.reduce((total, monto) => total + monto, 0n);
  const flete = suma(repartos.filter((monto) => monto > 0n));
  const rebaja = -suma(repartos.filter((monto) => monto < 0n));
  const avisos: string[] = [];
  if (flete > 0n) {
    const monto = verCostos ? ` Q${deCentavosEnteros(flete)} de` : '';
    avisos.push(
      `Este faltante tiene además${monto} costos adicionales que no se movieron: pida a su contador que revise en qué cuenta quedaron.`,
    );
  }
  if (rebaja > 0n) {
    const monto = verCostos ? ` de Q${deCentavosEnteros(rebaja)}` : '';
    avisos.push(
      `Este faltante tiene además una rebaja${monto} que no se movió: pida a su contador que revise en qué cuenta quedó.`,
    );
  }
  return avisos;
}

/** La factura que una línea tiene anotada, como se nombra en un aviso: «A-123». */
export interface FacturaAnotada {
  resolucion: string | null;
  serieFel: string | null;
  numeroFel: string | null;
}

export function facturasAnotadas(lineas: readonly FacturaAnotada[]): string[] {
  const numeros = lineas
    .filter((linea) => linea.resolucion === 'facturado')
    .map(({ serieFel, numeroFel }) => [serieFel, numeroFel].filter(Boolean).join('-'));
  return [...new Set(numeros)];
}

const PLAZO = 'Consulte pronto a su contador: la corrección tiene plazo.';

const enumerar = (facturas: readonly string[]): string =>
  facturas.length === 1 ? facturas[0]! : `${facturas.slice(0, -1).join(', ')} y ${facturas.at(-1)}`;

/** T-9 al anular un ajuste que tenía facturas anotadas; con varias, un solo aviso. */
export function avisosAlAnularFacturado(facturas: readonly string[]): string[] {
  if (facturas.length === 0) return [];
  const texto =
    facturas.length === 1
      ? `Este ajuste tenía anotada la factura ${enumerar(facturas)}. Anularlo no anula la factura: consulte a su contador qué hacer con ella.`
      : `Este ajuste tenía anotadas las facturas ${enumerar(facturas)}. Anularlo no anula las facturas: consulte a su contador qué hacer con ellas.`;
  return [`${texto} ${PLAZO}`];
}

/** T-9 al aprobar un error de registro que corrige un faltante ya facturado. */
export function avisosAlCorregirFacturado(facturas: readonly string[]): string[] {
  if (facturas.length === 0) return [];
  const anotadas = facturas.length === 1 ? 'anotada la factura' : 'anotadas las facturas';
  return [
    `El faltante que corrige ya tenía ${anotadas} ${enumerar(facturas)}: consulte a su contador si necesita una nota de crédito. ${PLAZO}`,
  ];
}
