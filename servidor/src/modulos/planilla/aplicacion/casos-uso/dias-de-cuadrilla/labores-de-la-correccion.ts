import type * as contrato from '../../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import { personasDe, porRegistrar, type GenteDeLasTarjetas } from './labores-en-siembras.js';
import type { CorreccionPreparada } from './preparar-correccion.js';

/** La gente como queda: lo de quien no cambió, más lo de quien se vuelve a escribir. */
function genteQueQueda({ leido, plan, cambios }: CorreccionPreparada): GenteDeLasTarjetas {
  const retiradas = new Set(cambios.personas.retiradas.map(({ asistencia }) => asistencia.id));
  return {
    renglones: [
      ...leido.detalle.renglones.filter((r) => !retiradas.has(r.asistenciaId)),
      ...cambios.personas.agregadas.flatMap(({ renglones }) => renglones),
    ],
    nombres: new Map([...leido.nombres, ...plan.leido.nombres]),
  };
}

/** Las tarjetas que se conservan y en las que alguien cambió. */
function conOtraGente({ cambios }: CorreccionPreparada): string[] {
  const { retiradas, agregadas } = cambios.personas;
  const tocadas = new Set([...retiradas, ...agregadas].flatMap(({ renglones }) => renglones.map((r) => r.tarjetaId)));
  const nuevas = new Set(cambios.tarjetas.agregadas.map(({ id }) => id));
  return cambios.tarjetas.escritas
    .filter(({ id, lugar }) => lugar && tocadas.has(id) && !nuevas.has(id))
    .map(({ id }) => id);
}

/** Lo que la corrección le pide a Cultivos: registrar las nuevas, cambiar la gente y retirar las que ya no van. */
export function ordenDeLaCorreccion(
  preparada: CorreccionPreparada,
  motivo: string | null,
): contrato.OrdenDeLaboresDelDia {
  const { leido, abierto, cambios } = preparada;
  const { id: diaId, fecha, localidadId } = leido.dia;
  const gente = genteQueQueda(preparada);
  const { agregadas, retiradas } = cambios.tarjetas;
  const reemplazo = (orden: number) => agregadas.find((t) => t.lugar && t.orden === orden)?.id ?? null;
  return {
    diaId,
    fecha,
    localidadId,
    tarjetas: porRegistrar(agregadas, { formas: abierto.formas, gente }),
    cambiarGente: conOtraGente(preparada).map((id) => ({ laborDelDiaId: id, personas: personasDe(id, gente) })),
    retirar: leido.detalle.tarjetas
      .filter(({ id, lugar }) => lugar && retiradas.includes(id))
      .map(({ id, orden }) => ({
        laborDelDiaId: id,
        motivo: motivo ?? 'Se corrigió en El día de la cuadrilla',
        reemplazadaPor: reemplazo(orden),
      })),
  };
}
