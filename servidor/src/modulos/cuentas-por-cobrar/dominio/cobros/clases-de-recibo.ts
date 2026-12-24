import { esDeControl } from '../clase-del-cargo.js';
import type { DocumentoPorCobrar } from '../documento-por-cobrar.js';
import type { AplicacionACargo } from '../reparto-de-abono.js';
import { ClaseDelSaldoObligatoria, RecibosDeDosClases } from './errores-de-pagos-en-caja.js';

/** `cobro`: abona documentos fiscales (recibo de cobro). `pago_de_control`: comprobantes de control (recibo de pago). */
export type ClaseDeRecibo = 'cobro' | 'pago_de_control';

/** El orden en que se toman los números y se guardan los recibos de un mismo pago (§25.4). */
const ORDEN_DE_CLASES: readonly ClaseDeRecibo[] = ['cobro', 'pago_de_control'];

/** Lo que no tiene factura (venta de control y «Otro cargo») lleva recibo de pago; lo demás, recibo de cobro (§6.3). */
export const claseDeReciboDe = (cargo: Pick<DocumentoPorCobrar, 'tipo'>): ClaseDeRecibo =>
  esDeControl(cargo) ? 'pago_de_control' : 'cobro';

/**
 * La clase del recibo de un cobro de oficina, que es uno solo: la de sus cargos y, sin cargos (un anticipo), la que se
 * eligió (§24.8-I). Nunca se supone.
 * @throws RecibosDeDosClases si abona documentos fiscales y comprobantes de control a la vez.
 * @throws ClaseDelSaldoObligatoria si no hay cargos y no se eligió.
 */
export function claseUnicaDeRecibo(
  cargos: Iterable<Pick<DocumentoPorCobrar, 'tipo'>>,
  elegida?: ClaseDeRecibo,
): ClaseDeRecibo {
  const clases = new Set([...cargos].map(claseDeReciboDe));
  if (clases.size > 1) throw new RecibosDeDosClases();
  const clase = clases.values().next().value ?? elegida;
  if (!clase) throw new ClaseDelSaldoObligatoria();
  return clase;
}

/** La clase que se propone para un anticipo: solo si las formas de venta activas son todas de una clase. */
export function claseSugerida(clasesDeFormasActivas: Iterable<'formal' | 'control'>): ClaseDeRecibo | null {
  const clases = [...new Set(clasesDeFormasActivas)];
  if (clases.length !== 1) return null;
  return clases[0] === 'formal' ? 'cobro' : 'pago_de_control';
}

/** Lo que lleva cada recibo de un pago en caja: su dinero y lo que abona. */
export interface ParteDelPago {
  clase: ClaseDeRecibo;
  montoCentavos: number;
  lineas: AplicacionACargo[];
}

export interface PagoPorRepartir {
  montoCentavos: number;
  lineas: readonly AplicacionACargo[];
  cargos: ReadonlyMap<string, { documento: Pick<DocumentoPorCobrar, 'tipo'> }>;
  /** En qué clase de recibo queda lo que no se aplica; obligatoria si no se puede deducir. */
  claseDelSaldo: ClaseDeRecibo | undefined;
}

function lineasPorClase({ lineas, cargos }: PagoPorRepartir): Map<ClaseDeRecibo, AplicacionACargo[]> {
  const porClase = new Map<ClaseDeRecibo, AplicacionACargo[]>();
  for (const linea of lineas) {
    const clase = claseDeReciboDe(cargos.get(linea.cargoId)!.documento);
    porClase.set(clase, [...(porClase.get(clase) ?? []), linea]);
  }
  return porClase;
}

/** La clase donde queda lo que sobra: la única de lo abonado, sin preguntar; con dos o sin abonos, la elegida. */
function claseDelSobrante(claseElegida: ClaseDeRecibo | undefined, abonadas: ClaseDeRecibo[]): ClaseDeRecibo {
  if (abonadas.length === 1) return abonadas[0]!;
  if (claseElegida) return claseElegida;
  throw new ClaseDelSaldoObligatoria();
}

const sumaDeLineas = (lineas: readonly Pick<AplicacionACargo, 'montoCentavos'>[]): number =>
  lineas.reduce((total, { montoCentavos }) => total + montoCentavos, 0);

/**
 * Reparte un solo pago en los recibos que le tocan: uno por clase (dos como mucho), con lo que sobra en la clase
 * indicada. La suma de las partes es exactamente lo pagado.
 * @throws ClaseDelSaldoObligatoria si sobra dinero y no se sabe en qué clase de recibo queda.
 */
export function repartirPorClase(pago: PagoPorRepartir): ParteDelPago[] {
  const porClase = lineasPorClase(pago);
  const sobrante = pago.montoCentavos - sumaDeLineas(pago.lineas);
  const delSobrante = sobrante > 0 ? claseDelSobrante(pago.claseDelSaldo, [...porClase.keys()]) : null;
  return ORDEN_DE_CLASES.filter((clase) => porClase.has(clase) || clase === delSobrante).map((clase) => {
    const lineas = porClase.get(clase) ?? [];
    return { clase, lineas, montoCentavos: sumaDeLineas(lineas) + (clase === delSobrante ? sobrante : 0) };
  });
}

/** La foto de la deuda de una clase antes y después de un recibo: lo abonado y retenido de sus cargos la baja. */
export function fotoDeSaldos(anteriorCentavos: number, rebajas: readonly Pick<AplicacionACargo, 'montoCentavos'>[]) {
  return { saldoAnteriorCentavos: anteriorCentavos, saldoNuevoCentavos: anteriorCentavos - sumaDeLineas(rebajas) };
}
