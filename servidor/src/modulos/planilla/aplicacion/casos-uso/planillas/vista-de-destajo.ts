import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { contadasEnElRecargo } from '../../../dominio/asueto-a-destajo.js';
import { loProducido } from '../../../dominio/dias-comunes-en-descanso.js';
import { seCorrigeEn } from '../../dias-comunes-en-descanso.js';
import type { FechaConHorasSinProducirDto, FechaConUnidadesSinSepararDto } from '../../dto/dias-comunes.dto.js';
import type { LoPendienteDeDestajo, PendienteDeDestajo } from '../../pendientes-de-destajo.js';
import { conSuUnidad } from '../../impresion/escritura-de-la-cuenta.js';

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

const sumaDeHoras = (anotado: PendienteDeDestajo['anotado']): string =>
  deCentavos(anotado.reduce((suma, { cantidad }) => suma + aCentavos(cantidad ?? '0'), 0));

/** Las unidades sin parte de ese día: «40 cajas». */
function unidadesDelDia({ sinParte }: PendienteDeDestajo): string | null {
  if (sinParte.length === 0) return null;
  const total = loProducido(sinParte);
  return total ? conSuUnidad(total.cantidad, total.unidad) : 'unidades de varios conceptos';
}

/** Las horas con recargo que ya tiene el día y lo que dicen haber producido. */
function yaConRecargo(dia: PendienteDeDestajo) {
  const { conRecargo } = dia;
  if (conRecargo.length === 0) return null;
  const conProducido = conRecargo.filter(({ producido }) => producido);
  const producido = loProducido(
    conProducido.map((r) => ({ ...r, clase: 'unidades', cantidad: r.producido!, unidad: r.unidadProducida })),
  );
  return {
    horas: sumaDeHoras(conRecargo),
    producido: producido ? conSuUnidad(producido.cantidad, producido.unidad) : null,
    contadas: deCentavos(contadasEnElRecargo(dia)),
  };
}

function montoPorResponder({ montosSinResponder }: PendienteDeDestajo, conMontos: boolean) {
  if (montosSinResponder.length === 0) return null;
  const total = montosSinResponder.reduce((suma, { monto }) => suma + aCentavos(monto ?? '0'), 0);
  return { monto: conMontos ? deCentavos(total) : null };
}

const horasSinProducirPorFecha = (pendientes: readonly PendienteDeDestajo[]): FechaConHorasSinProducirDto[] =>
  porFecha(pendientes, (dia) => ({
    trabajadorId: dia.trabajadorId,
    nombre: dia.nombre,
    horas: sumaDeHoras(dia.anotado),
    unidadesDelDia: unidadesDelDia(dia),
  }));

interface LoQueSeVe {
  /** La diferencia estimada solo se dice de una aprobada, a quien ve montos y si la empresa propone el reparto. */
  conDiferencia: boolean;
  conMontos: boolean;
}
const unidadesSinSepararPorFecha = (
  pendientes: readonly PendienteDeDestajo[],
  { conDiferencia, conMontos }: LoQueSeVe,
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
      yaConRecargo: yaConRecargo(dia),
      montoPorResponder: montoPorResponder(dia, conMontos),
      ...(conDiferencia && { diferencia: deCentavos(Math.round(pagado / RECARGO_DE_LA_TARDE_ENTRE)) }),
    };
  });

/** Lo que la pantalla pregunta; sin planilla que mirar, nada. */
export const vistaDeDestajo = (pendiente: LoPendienteDeDestajo | null, vista: LoQueSeVe) => ({
  horasSinProducir: horasSinProducirPorFecha(pendiente?.horasSinProducir ?? []),
  unidadesEnMedioAsueto: unidadesSinSepararPorFecha(pendiente?.unidadesSinSeparar ?? [], vista),
});
