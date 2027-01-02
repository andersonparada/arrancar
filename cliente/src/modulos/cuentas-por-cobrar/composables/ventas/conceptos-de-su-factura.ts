/** El concepto de ingreso que «Registrar su factura» pide de lo vendido sin él (VISTA-96-C), sin Vue. */
import type { ConceptoInactivo, ConceptoPedido, ProductoPorElegir } from '../../servicios/su-factura.api';

/** Lo elegido por producto; vacío mientras no se diga. */
export type Elegidos = Record<string, string>;

/** Lo ya elegido que todavía se ofrezca se conserva; lo demás vuelve a la propuesta. */
export const elegidosAlAbrir = (productos: readonly ProductoPorElegir[], antes: Elegidos = {}): Elegidos =>
  Object.fromEntries(
    productos.map(({ productoId, propuestoId, conceptos }) => {
      const sirve = conceptos.find(({ id }) => id === antes[productoId]);
      return [productoId, sirve?.id ?? propuestoId ?? ''];
    }),
  );

const enLista = (nombres: readonly string[]): string =>
  new Intl.ListFormat('es', { type: 'conjunction' }).format(nombres.map((nombre) => `«${nombre}»`));

export const textoDelInactivo = ({ nombre, productos }: ConceptoInactivo): string =>
  `${enLista(productos)} se ${productos.length > 1 ? 'vendieron' : 'vendió'} con el concepto «${nombre}», que hoy está inactivo.`;

export const comoReactivar = (puedeEditar: boolean): string =>
  puedeEditar
    ? 'Reactívelo en Conceptos de ingreso y vuelva a esta venta.'
    : 'Pida a la persona que administra la empresa o a su contador que lo reactive; después podrá registrar la factura.';

export const faltaPorInactivos = (inactivos: readonly ConceptoInactivo[]): string | null =>
  inactivos.length ? `Falta reactivar el concepto «${inactivos[0]!.nombre}».` : null;

export const explicacionDeLoQueFalta = (productos: number): string =>
  `Cuando se hizo la venta, ${productos > 1 ? 'estos productos no tenían' : 'este producto no tenía'} concepto de ingreso. ` +
  `${productos > 1 ? 'Elíjalos' : 'Elíjalo'} para guardar la factura. No cambia el total ni el impuesto.`;

export function faltaDeConceptos(productos: readonly ProductoPorElegir[], elegidos: Elegidos): string | null {
  const falta = productos.find(({ productoId }) => !elegidos[productoId]);
  if (!falta) return null;
  // Sin ninguno que elegir no se le pide elegir: arriba ya dice cómo reactivar o crear uno.
  if (falta.conceptos.length === 0) return `No hay un concepto de ingreso que elegir para «${falta.nombre}».`;
  return `Diga el concepto de ingreso de «${falta.nombre}».`;
}

export const conceptosPedidos = (productos: readonly ProductoPorElegir[], elegidos: Elegidos): ConceptoPedido[] =>
  productos.map(({ productoId }) => ({ productoId, conceptoDeIngresoId: elegidos[productoId]! }));

export function avisoSinConceptos(tipo: ProductoPorElegir['tipo'], puedeCrear: boolean): string {
  const sin = `No hay conceptos de ingreso para ${tipo === 'bien' ? 'bienes' : 'servicios'}.`;
  // Puede haber uno inactivo: reactivarlo evita crearlo repetido.
  return puedeCrear
    ? `${sin} Si tiene alguno inactivo, reactívelo; si no, cree uno. Después vuelva a esta venta.`
    : `${sin} Pida a la persona que administra la empresa o a su contador que reactive o cree uno; después podrá registrar la factura.`;
}

/** Los tipos para los que no hay ningún concepto que elegir, sin repetir. */
export const tiposSinConceptos = (productos: readonly ProductoPorElegir[]): ProductoPorElegir['tipo'][] => [
  ...new Set(productos.filter(({ conceptos }) => conceptos.length === 0).map(({ tipo }) => tipo)),
];

export const AVISO_DE_LA_CUENTA =
  'El ingreso de esta venta ya se anotó en la cuenta general y ahí se queda. Si hace falta, su contador lo pasa a la ' +
  'cuenta de este concepto.';

export const vaAOtraCuenta = (producto: ProductoPorElegir, elegido: string | undefined): boolean =>
  producto.conceptos.some(({ id, otraCuenta }) => id === elegido && otraCuenta);

export const ayudaDelPropuesto = (producto: ProductoPorElegir, elegido: string | undefined): string | undefined =>
  producto.esElDeHoy && elegido === producto.propuestoId
    ? 'Es el que el producto tiene hoy. Cámbielo si no corresponde.'
    : undefined;
