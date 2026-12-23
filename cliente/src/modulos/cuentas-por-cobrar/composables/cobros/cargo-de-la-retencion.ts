import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { CargoParaCobrar, RetencionPorDescontar } from '../../servicios/tipos-de-cobros';
import { cargosConMonto, type EdicionDeCobro } from './edicion-de-cobro';

/**
 * De qué cargo se descuenta cada retención. Una factura puede tener dos cargos (lo que volvió a la bandeja se ingresa
 * aparte) y la retención vale en cualquiera: se propone el más antiguo donde quepa entera y el usuario puede cambiarlo.
 */

const centavosDe = (texto: string): number => aCentavos(texto) ?? 0;

/** Los cargos con saldo de la factura retenida; `cargos` viene del más antiguo al más nuevo. */
export const cargosDeLaFactura = (
  { documentoId }: Pick<RetencionPorDescontar, 'documentoId'>,
  cargos: CargoParaCobrar[],
): CargoParaCobrar[] => (documentoId ? cargos.filter((cargo) => cargo.documentoId === documentoId) : []);

/** Lo que este cobro ya le baja al cargo: el dinero, las retenciones por informar y las ya ubicadas. */
function ocupadoEn(
  edicion: EdicionDeCobro,
  cargoId: string,
  ubicadas: ReadonlyArray<{ cargoId: string; monto: string }>,
): number {
  const conDinero = edicion.forma !== 'solo_retenciones' && cargosConMonto(edicion).includes(cargoId);
  const nuevas = edicion.retencionesNuevas.filter((retencion) => retencion.cargoId === cargoId);
  const retenciones = [...nuevas, ...ubicadas.filter((retencion) => retencion.cargoId === cargoId)];
  const dinero = conDinero ? centavosDe(edicion.aplicado[cargoId]!) : 0;
  return retenciones.reduce((suma, { monto }) => suma + centavosDe(monto), dinero);
}

type Ubicada = { cargoId: string; monto: string };

/** El que dijo el usuario; en una retención de un documento del libro, solo si es un cargo de su factura. */
function elegidoPorElUsuario(
  edicion: EdicionDeCobro,
  retencion: RetencionPorDescontar,
  cargos: CargoParaCobrar[],
): string | null {
  const elegido = edicion.cargosDeRetencion[retencion.id] ?? null;
  if (!retencion.documentoId) return elegido;
  return cargosDeLaFactura(retencion, cargos).some(({ id }) => id === elegido) ? elegido : null;
}

/** El más antiguo donde quepa entera; si en ninguno cabe, el más antiguo (el servidor explica por qué no). */
function proponer(
  { edicion, ubicadas }: { edicion: EdicionDeCobro; ubicadas: Ubicada[] },
  { monto }: RetencionPorDescontar,
  candidatos: CargoParaCobrar[],
): string | null {
  const cabe = candidatos.find(
    ({ id, saldo }) => centavosDe(saldo) - ocupadoEn(edicion, id, ubicadas) >= centavosDe(monto),
  );
  return (cabe ?? candidatos[0])?.id ?? null;
}

/** La edición con el cargo de cada retención marcada: lo que dijo el usuario o, si no, el propuesto. */
export function conCargosDeRetencion(
  edicion: EdicionDeCobro,
  disponibles: RetencionPorDescontar[],
  cargos: CargoParaCobrar[],
): EdicionDeCobro {
  const marcadas = disponibles.filter(({ id }) => edicion.retencionesElegidas.includes(id));
  const resueltos = { ...edicion.cargosDeRetencion };
  const ubicadas: Ubicada[] = [];
  const porProponer: RetencionPorDescontar[] = [];
  for (const retencion of marcadas) {
    const cargoId = elegidoPorElUsuario(edicion, retencion, cargos);
    if (cargoId) ubicadas.push({ cargoId, monto: retencion.monto });
    else if (retencion.documentoId) porProponer.push(retencion);
  }
  for (const retencion of porProponer) {
    const cargoId = proponer({ edicion, ubicadas }, retencion, cargosDeLaFactura(retencion, cargos));
    resueltos[retencion.id] = cargoId;
    if (cargoId) ubicadas.push({ cargoId, monto: retencion.monto });
  }
  return { ...edicion, cargosDeRetencion: resueltos };
}
