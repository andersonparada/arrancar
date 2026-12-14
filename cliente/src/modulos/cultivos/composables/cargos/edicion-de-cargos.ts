import type { DatosDeCargos, PropuestaDeCargos, RenglonDePropuesta } from '../../servicios/cargos-de-depreciacion.api';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { centavosDe } from '../asignaciones/edicion-de-asignacion';
import { mesDeHoy, primerDiaDelMes } from '../repartos/edicion-de-reparto';

export { mesDeHoy, primerDiaDelMes };

/** Lo que el usuario decide de cada activo de la propuesta. */
export interface DecisionDeCargo {
  incluir: boolean;
  monto: string;
  /** Solo cuenta si el activo va a la bolsa: `null` es la bolsa común; con un ciclo, ese ciclo. */
  cicloId: string | null;
  rubroId: string | null;
}

/** Lo escrito en la ventana de cargar depreciación; `mes` va como el campo de mes («2026-11»). */
export interface EdicionDeCargos {
  abierta: boolean;
  localidadId: string | null;
  mes: string;
  decisiones: Record<string, DecisionDeCargo>;
}

export const CARGOS_CERRADOS: EdicionDeCargos = { abierta: false, localidadId: null, mes: '', decisiones: {} };

/** La ventana de cargar: este mes y la localidad de la vez anterior si la hay. */
export const cargosNuevos = (localidadId: string | null): EdicionDeCargos => ({
  ...CARGOS_CERRADOS,
  abierta: true,
  localidadId,
  mes: mesDeHoy(),
});

/** ¿El servidor deja cargar este activo? Solo si tiene algo pendiente y ningún motivo en contra. */
export const sePuedeCargar = (renglon: RenglonDePropuesta): boolean =>
  renglon.motivoDeNoCarga === null && Number(renglon.pendiente) > 0;

/**
 * Una maquinaria que ya tiene un cargo parcial en el mes: ese destino (casi seguro la bolsa) ya está usado, así que no
 * se marca de entrada; el usuario la marca y elige otro destino si quiere repartir el resto.
 */
export const tieneCargoParcial = (renglon: RenglonDePropuesta): boolean =>
  renglon.destino === 'bolsa' && Number(renglon.cargado) > 0;

/** La plantación solo tiene un destino (su campaña): se carga completa, no se puede repartir. */
export const montoFijo = (renglon: RenglonDePropuesta): boolean => renglon.destino === 'campana';

/** Lo que se marca de entrada: lo que se puede cargar y no tiene ya un cargo parcial, con el rubro del servidor. */
export function decisionesDeLaPropuesta(propuesta: PropuestaDeCargos | null): Record<string, DecisionDeCargo> {
  const renglones = propuesta?.renglones ?? [];
  return Object.fromEntries(
    renglones.map((renglon) => [
      renglon.activoFijoId,
      {
        incluir: sePuedeCargar(renglon) && !tieneCargoParcial(renglon),
        monto: renglon.pendiente,
        cicloId: null,
        rubroId: renglon.rubroId,
      },
    ]),
  );
}

/** Los activos marcados, con su renglón y su decisión. */
function marcados(edicion: EdicionDeCargos, propuesta: PropuestaDeCargos) {
  const pares: Array<{ renglon: RenglonDePropuesta; decision: DecisionDeCargo }> = [];
  for (const renglon of propuesta.renglones) {
    const decision = edicion.decisiones[renglon.activoFijoId];
    if (decision?.incluir && sePuedeCargar(renglon)) pares.push({ renglon, decision });
  }
  return pares;
}

/** Qué está mal en un activo marcado, con palabras; `null` si está bien. */
function problemaDelActivo(renglon: RenglonDePropuesta, decision: DecisionDeCargo): string | null {
  const monto = centavosDe(decision.monto);
  const nombre = `${renglon.activoCodigo} · ${renglon.activoDescripcion}`;
  if (monto === null || monto <= 0)
    return `${nombre}: escriba el monto en quetzales, mayor que cero y con hasta dos decimales.`;
  if (montoFijo(renglon) && monto !== centavosDe(renglon.pendiente))
    return `${nombre}: una plantación se carga completa a su campaña (${formatearMonto(renglon.pendiente)}).`;
  if (monto > (centavosDe(renglon.pendiente) ?? 0))
    return `${nombre}: el monto pasa de lo pendiente (${formatearMonto(renglon.pendiente)}).`;
  if (!decision.rubroId) return `${nombre}: elija el rubro al que se carga la depreciación.`;
  return null;
}

/** Qué falta para poder cargar, dicho con palabras; `null` si ya se puede. */
export function faltaParaCargar(edicion: EdicionDeCargos, propuesta: PropuestaDeCargos | null): string | null {
  if (!edicion.localidadId) return 'Elija la localidad.';
  if (!primerDiaDelMes(edicion.mes)) return 'Elija el mes.';
  if (!propuesta) return 'Calculando la propuesta…';
  const elegidos = marcados(edicion, propuesta);
  if (!elegidos.length) return 'Marque al menos un activo para cargar su depreciación.';
  for (const { renglon, decision } of elegidos) {
    const problema = problemaDelActivo(renglon, decision);
    if (problema) return problema;
  }
  return null;
}

/** Lo que se manda: sin monto el servidor carga todo lo pendiente; la plantación no manda ciclo (va a su campaña). */
export function datosDeCargos(edicion: EdicionDeCargos, propuesta: PropuestaDeCargos): DatosDeCargos {
  return {
    localidadId: edicion.localidadId ?? '',
    mes: primerDiaDelMes(edicion.mes) ?? '',
    cargos: marcados(edicion, propuesta).map(({ renglon, decision }) => ({
      activoFijoId: renglon.activoFijoId,
      cicloId: renglon.destino === 'bolsa' ? decision.cicloId : null,
      rubroId: decision.rubroId,
      monto:
        montoFijo(renglon) || centavosDe(decision.monto) === centavosDe(renglon.pendiente)
          ? null
          : decision.monto.trim(),
    })),
  };
}

/** El total que se cargaría, en centavos, con los activos marcados. */
export const totalACargar = (edicion: EdicionDeCargos, propuesta: PropuestaDeCargos): number =>
  marcados(edicion, propuesta).reduce((suma, { decision }) => suma + (centavosDe(decision.monto) ?? 0), 0);

/** Cuántos activos de la propuesta no se pueden cargar todavía. */
export const cuantosNoSePueden = (propuesta: PropuestaDeCargos | null): number =>
  (propuesta?.renglones ?? []).filter((renglon) => !sePuedeCargar(renglon)).length;
