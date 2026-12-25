import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import * as reglas from '../../../dominio/dias-de-cuadrilla/pago-aparte.js';
import { DIA_ENTERO } from '../../../dominio/dias-de-cuadrilla/partes-del-dia.js';
import { horasOrdinariasDelDia } from '../../../dominio/reglas-de-novedad.js';
import type { PorAtenderDto } from '../../dto/pendientes-de-dias.dto.js';
import type { AnotadoEnDescanso, ConsultasDePendientes } from '../../puertos/puertos-de-atencion.js';
import type { CondicionDelDia, ConsultasDeDias } from '../../puertos/puertos-de-dias.js';

export interface DependenciasDeHoras {
  pendientesDeDias: ConsultasDePendientes;
  consultas: Pick<ConsultasDeDias, 'condiciones'>;
}

const aCentesimas = (horas: string | null) => (horas === null ? null : aCentavos(horas));

/** Las mismas horas que se pagarían al atender con recargo sin escribir otras. */
function horasDe(anotado: AnotadoEnDescanso, condicion: CondicionDelDia): string {
  const jornada = horasOrdinariasDelDia(condicion.jornada, condicion.horasSemanales);
  const extrasSinRevision = reglas.extrasSinRevision({
    horasExtra: aCentesimas(anotado.horasExtra),
    renglones: anotado.renglones.map((r) => ({ forma: r.forma, horas: aCentesimas(r.horas) })),
    jornada,
    enOtraRevision: anotado.enOtrasRevisiones.map(aCentavos),
  });
  const parte = Math.round(Number(anotado.parte) * DIA_ENTERO);
  const causa = 'descanso_o_asueto';
  return deCentavos(reglas.horasPorPagar({ causa, horas: null, jornada, parte, extrasSinRevision }));
}

/** La condición de cada persona en cada fecha, con una consulta por fecha. */
async function condicionesPorFecha(consultas: DependenciasDeHoras['consultas'], pendientes: PorAtenderDto[]) {
  const porFecha = new Map<string, Map<string, CondicionDelDia>>();
  for (const fecha of new Set(pendientes.map((p) => p.fecha))) {
    const ids = pendientes.filter((p) => p.fecha === fecha).map((p) => p.trabajadorId);
    porFecha.set(fecha, await consultas.condiciones(ids, fecha));
  }
  return porFecha;
}

/** A los pendientes de descanso o asueto les pone las horas que se pagarán, para verlas antes de confirmar. */
export async function conHorasPorRecargar(
  { pendientesDeDias, consultas }: DependenciasDeHoras,
  porAtender: PorAtenderDto[],
): Promise<PorAtenderDto[]> {
  const delRecargo = porAtender.filter((p) => p.causa === 'descanso_o_asueto');
  const anotado = await pendientesDeDias.anotadoEnDescanso(delRecargo.map((p) => p.asistenciaId));
  const porAsistencia = new Map(anotado.map((a) => [a.asistenciaId, a]));
  const condiciones = await condicionesPorFecha(consultas, delRecargo);
  return porAtender.map((pendiente) => {
    const suyo = porAsistencia.get(pendiente.asistenciaId);
    const condicion = condiciones.get(pendiente.fecha)?.get(pendiente.trabajadorId);
    if (pendiente.causa !== 'descanso_o_asueto' || !suyo || !condicion) return pendiente;
    return { ...pendiente, horas: horasDe(suyo, condicion) };
  });
}
