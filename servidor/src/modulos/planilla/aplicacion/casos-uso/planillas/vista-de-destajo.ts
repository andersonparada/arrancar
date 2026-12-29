import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { loProducido } from '../../../dominio/dias-comunes-en-descanso.js';
import { seCorrigeEn } from '../../dias-comunes-en-descanso.js';
import type { FechaConHorasSinProducirDto, FechaConUnidadesSinSepararDto } from '../../dto/dias-comunes.dto.js';
import type { LoPendienteDeDestajo, PendienteDeDestajo } from '../../pendientes-de-destajo.js';

/** La tarde de un medio asueto es la mitad de la jornada, y su recargo, la mitad de lo que vale. */
const RECARGO_DE_LA_TARDE_ENTRE = 4;

function porFecha<T>(pendientes: readonly PendienteDeDestajo[], persona: (dia: PendienteDeDestajo) => T) {
  const fechas = new Map<string, { fecha: string; personas: T[] }>();
  for (const dia of pendientes) {
    const fila = fechas.get(dia.fecha) ?? { fecha: dia.fecha, personas: [] };
    fila.personas.push(persona(dia));
    fechas.set(dia.fecha, fila);
  }
  return [...fechas.values()];
}

const horasSinProducirPorFecha = (pendientes: readonly PendienteDeDestajo[]): FechaConHorasSinProducirDto[] =>
  porFecha(pendientes, ({ trabajadorId, nombre, anotado }) => {
    const horas = anotado.reduce((suma, { cantidad }) => suma + aCentavos(cantidad ?? '0'), 0);
    return { trabajadorId, nombre, horas: deCentavos(horas) };
  });

/** La diferencia estimada solo se dice de una aprobada, a quien ve montos y si la empresa propone el reparto. */
const unidadesSinSepararPorFecha = (
  pendientes: readonly PendienteDeDestajo[],
  { conDiferencia }: { conDiferencia: boolean },
): FechaConUnidadesSinSepararDto[] =>
  porFecha(pendientes, (dia) => {
    const producido = new Set(dia.anotado.map(({ conceptoId }) => conceptoId)).size === 1 && loProducido(dia.anotado);
    const pagado = dia.anotado.reduce((suma, novedad) => suma + aCentavos(novedad.pagado), 0);
    return {
      trabajadorId: dia.trabajadorId,
      nombre: dia.nombre,
      unidades: producido ? producido.cantidad : null,
      unidad: producido ? producido.unidad : null,
      jornada: deCentavos(dia.jornada),
      seCorrigeEn: seCorrigeEn(dia),
      ...(conDiferencia && { diferencia: deCentavos(Math.round(pagado / RECARGO_DE_LA_TARDE_ENTRE)) }),
    };
  });

/** Lo que la pantalla pregunta; sin planilla que mirar, nada. */
export const vistaDeDestajo = (pendiente: LoPendienteDeDestajo | null, vista: { conDiferencia: boolean }) => ({
  horasSinProducir: horasSinProducirPorFecha(pendiente?.horasSinProducir ?? []),
  unidadesEnMedioAsueto: unidadesSinSepararPorFecha(pendiente?.unidadesSinSeparar ?? [], vista),
});
