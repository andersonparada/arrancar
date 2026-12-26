import type { PersonaGuardada } from '../../../dominio/dias-de-cuadrilla/completar-pendientes.js';
import { horasOrdinariasDelDia } from '../../../dominio/reglas-de-novedad.js';
import type { AsistenciaPorCompletar } from '../../puertos/puertos-de-atencion.js';
import type { CondicionDelDia } from '../../puertos/puertos-de-dias.js';

/**
 * Lo guardado de una persona, con el precio de cada labor, visto con su condición de esa fecha. Quien no tenía sueldo ese
 * día no pasa a tenerlo porque su condición se haya cambiado después.
 * `jornal` es el concepto del jornal de la finca, para quien su condición no tiene uno propio.
 */
export function personaGuardada(
  asistencia: AsistenciaPorCompletar,
  condicion: CondicionDelDia,
  jornal: string,
): PersonaGuardada {
  const deHoy = condicion.tipoDePago === 'sueldo' ? 'destajo' : condicion.tipoDePago;
  return {
    trabajadorId: asistencia.trabajadorId,
    causa: asistencia.causa,
    trabajada: asistencia.trabajada,
    tipoDePago: asistencia.conSueldo ? 'sueldo' : deHoy,
    jornada: horasOrdinariasDelDia(condicion.jornada, condicion.horasSemanales),
    horasQueEsperan: asistencia.horasQueEsperan,
    horasCortas: asistencia.horasCortas ?? null,
    porHoraSoloMinimo: asistencia.porHoraSoloMinimo ?? false,
    conceptoDelJornal: condicion.conceptoPorDiaId ?? jornal,
    renglones: asistencia.renglones.map((r) => ({
      ...r,
      precio: r.precio === null ? null : { id: r.precioDeLaborId!, precio: r.precio },
    })),
  };
}
