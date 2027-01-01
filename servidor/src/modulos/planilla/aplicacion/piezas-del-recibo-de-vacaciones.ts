import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { calcularReciboDeComplemento } from '../dominio/calculo/recibo-de-vacaciones.js';
import type { MedidorDeComplementos } from './medidor-de-complementos.js';
import type { ConceptoDeCalculo, EntradaDeCalculo } from '../dominio/calculo/entrada.js';
import { finDeLaSemana } from '../dominio/calculo/calendario-de-calculo.js';
import type { SeptimoPorCompletar } from '../dominio/calculo/septimo-por-completar.js';
import { esNaturalezaDeEmbargo } from '../dominio/naturalezas.js';
import { fechasDe } from './goces-del-calculo.js';
import type { PersonaParaCalcular, PlanillaParaLeer } from './puertos/puertos-de-calculo.js';
import type { ConsultasDeGocesDelCalculo, GocePorPagar, GoceRegistrado } from './puertos/puertos-de-vacaciones.js';

/** Los conceptos de la condición no van en el recibo de vacaciones: su sueldo y sus descuentos siguen en la ordinaria. */
export const sinAsignados = (persona: PersonaParaCalcular): PersonaParaCalcular => ({
  ...persona,
  novedades: [],
  novedadesPrevias: [],
  tramos: persona.tramos.map((tramo) => ({ ...tramo, asignados: [] })),
});

/** De los descuentos programados, solo los embargos alcanzan las vacaciones; las cuotas de préstamos y anticipos no. */
export function soloEmbargos(entrada: EntradaDeCalculo, conceptos: readonly ConceptoDeCalculo[]) {
  const embargos = new Set(conceptos.filter((c) => esNaturalezaDeEmbargo(c.naturaleza)).map(({ id }) => id));
  return entrada.descuentos.filter(({ conceptoId }) => embargos.has(conceptoId));
}

export const mesesDe = (goce: GoceRegistrado): string[] => [
  ...new Set(fechasDe(goce).map((fecha) => fecha.slice(0, 7))),
];

/** Los días del goce como un solo tramo: para la entrada del motor no importa su salario. */
export const comoTramo = (goce: GoceRegistrado) => ({
  tramos: [{ desde: goce.primerDia, dias: fechasDe(goce).length }],
});

export const mesDelSeptimo = ({ semanaDesde }: SeptimoPorCompletar): string => finDeLaSemana(semanaDesde).slice(0, 7);

/** Con el candado de sus personas y leídos otra vez: un goce anulado mientras se esperaba ya no se paga. */
export async function porPagarConCandado(
  goces: ConsultasDeGocesDelCalculo,
  planilla: PlanillaParaLeer,
): Promise<GocePorPagar[]> {
  const leidos = await goces.porPagar(planilla);
  await goces.bloquearPersonas(leidos.map(({ trabajadorId }) => trabajadorId));
  return goces.porPagar(planilla);
}

/** El recibo del complemento de un goce «con su sueldo»; `null` si con su sueldo ya quedaron pagadas (PL-COM-e). */
export async function complementoDe(
  medidor: Pick<MedidorDeComplementos, 'medir'>,
  datos: {
    operador: Operador;
    planilla: { propiedades: { fechaDePago: string } };
    registrado: GocePorPagar;
    entrada: EntradaDeCalculo;
  },
) {
  const { operador, planilla, registrado, entrada } = datos;
  const { monto, avisos } = await medidor.medir(operador, registrado);
  if (monto === 0) return null;
  const { novedadId, primerDia } = registrado;
  const { fechaDePago } = planilla.propiedades;
  return calcularReciboDeComplemento(entrada, { novedadId, primerDia, monto, fechaDePago, avisos });
}
