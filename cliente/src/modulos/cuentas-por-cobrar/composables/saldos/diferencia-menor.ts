import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import type { CargoParaCobrar, RetencionPorDescontar } from '../../servicios/tipos-de-cobros';
import type { EdicionDeCobro } from '../cobros/edicion-de-cobro';

const centavosDe = (texto: string): number => aCentavos(texto) ?? 0;

/** Lo que las retenciones de este cobro le rebajan a una factura. */
export function retenidoDe(
  edicion: EdicionDeCobro,
  cargo: CargoParaCobrar,
  disponibles: RetencionPorDescontar[],
): number {
  const nuevas = edicion.retencionesNuevas.filter(({ cargoId }) => cargoId === cargo.id);
  // Cada retención baja un solo cargo (`conCargosDeRetencion`): restarla en los dos de una factura perdonaría de más.
  const elegidas = disponibles.filter(
    ({ id }) => edicion.retencionesElegidas.includes(id) && edicion.cargosDeRetencion[id] === cargo.id,
  );
  return [...nuevas, ...elegidas].reduce((suma, { monto }) => suma + centavosDe(monto), 0);
}

/** Lo escrito en el cobro, las retenciones ya informadas y el tope de la empresa. */
export interface ContextoDeDiferencias {
  edicion: EdicionDeCobro;
  disponibles: RetencionPorDescontar[];
  topeCentavos: number;
}

/**
 * Lo que a una factura le quedaría debiendo después de este cobro, si es tan poco que se puede perdonar como
 * diferencia menor (hasta el tope de la empresa). Cero si no se cobra la factura o no hay qué perdonar.
 */
export function faltantePerdonable(contexto: ContextoDeDiferencias, cargo: CargoParaCobrar): number {
  const { edicion, disponibles, topeCentavos } = contexto;
  const cobrado = centavosDe(edicion.aplicado[cargo.id] ?? '');
  if (cobrado <= 0) return 0;
  const faltante = centavosDe(cargo.saldo) - cobrado - retenidoDe(edicion, cargo, disponibles);
  return faltante > 0 && faltante <= topeCentavos ? faltante : 0;
}

/** Las diferencias que de verdad se van a perdonar: las marcadas que todavía caben. */
export function diferenciasDelCobro(
  contexto: ContextoDeDiferencias,
  cargos: CargoParaCobrar[],
): { cargoId: string; monto: string }[] {
  if (contexto.edicion.forma === 'solo_retenciones') return [];
  return cargos
    .filter(({ id }) => contexto.edicion.perdonadas.includes(id))
    .map((cargo) => ({ cargoId: cargo.id, centavos: faltantePerdonable(contexto, cargo) }))
    .filter(({ centavos }) => centavos > 0)
    .map(({ cargoId, centavos }) => ({ cargoId, monto: centavosATexto(centavos) }));
}
