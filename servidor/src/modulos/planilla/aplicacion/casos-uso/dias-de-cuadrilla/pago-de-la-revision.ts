import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  exigirQueSePagueComoExtra,
  precioDeLasHorasQueEsperan,
} from '../../../dominio/dias-de-cuadrilla/atencion-de-revision.js';
import type { NovedadDelPlan } from '../../../dominio/dias-de-cuadrilla/novedades-de-la-persona.js';
import type { Novedad } from '../../../dominio/novedad.js';
import { horasOrdinariasDelDia } from '../../../dominio/reglas-de-novedad.js';
import type { RevisionGuardada } from '../../puertos/puertos-de-correccion-de-dias.js';
import type { DiaDeLaOficina } from './cambio-de-la-oficina.js';
import type { DependenciasDeAtencion } from './dependencias-de-dias.js';
import { novedadDelDia } from './novedad-del-dia.js';

export interface PorPagar {
  revision: RevisionGuardada;
  dia: DiaDeLaOficina;
}

/** Las labores de la persona, en el orden de sus tarjetas, con las horas en centésimas. */
export function laboresDe({ dia, revision }: PorPagar) {
  const { tarjetas, renglones } = dia.leido.detalle;
  const orden = new Map(tarjetas.map((t) => [t.id, t.orden]));
  return renglones
    .filter((r) => r.asistenciaId === revision.asistenciaId)
    .sort((a, b) => orden.get(a.tarjetaId)! - orden.get(b.tarjetaId)!)
    .map((r) => ({ ...r, horas: r.horas === null ? null : aCentavos(r.horas) }));
}

/** Las horas sobre las que se midió ese día: las del día corto si se le aplicó, o las de su jornada. */
export function jornadaDeEseDia({ dia, revision }: PorPagar, jornada: number): number {
  const asistencia = dia.leido.detalle.asistencias.find(({ id }) => id === revision.asistenciaId);
  const horas = dia.leido.dia.horasDelDiaCorto;
  return asistencia?.parteDeLaJornada && horas ? aCentavos(horas) : jornada;
}

export async function crearNovedad(dependencias: DependenciasDeAtencion, novedad: Novedad): Promise<string> {
  await dependencias.novedades.agregarVarias([novedad]);
  return novedad.id.valor;
}

/** Las horas que esperaban, como novedad de horas extra; la revisión es su documento de origen. */
export async function pagarComoExtra(
  dependencias: DependenciasDeAtencion,
  operador: Operador,
  porPagar: PorPagar,
): Promise<string> {
  const { revision, dia } = porPagar;
  const suyas = dia.leido.detalle.revisiones.filter((r) => r.asistenciaId === revision.asistenciaId);
  exigirQueSePagueComoExtra(
    revision.causa,
    suyas.map(({ causa }) => causa),
  );
  const esperan = aCentavos(revision.horas!);
  const deSuJornada = horasOrdinariasDelDia(dia.condicion.jornada, dia.condicion.horasSemanales);
  const jornada = jornadaDeEseDia(porPagar, deSuJornada);
  const precio = precioDeLasHorasQueEsperan(laboresDe(porPagar), { jornada, esperan });
  const { horasExtra } = await dependencias.consultas.conceptosDelDia();
  return crearNovedad(
    dependencias,
    novedadDeExtra(operador, porPagar, { conceptoId: horasExtra, cantidad: esperan, precio }),
  );
}

/** La revisión es el documento de origen de la novedad que crea. */
function novedadDeExtra(
  operador: Operador,
  { revision, dia }: PorPagar,
  datos: Pick<NovedadDelPlan, 'conceptoId' | 'cantidad' | 'precio'>,
): Novedad {
  return novedadDelDia(
    { ...datos, clase: 'horas', parteDelDia: null, parteGarantizada: null, renglon: null },
    {
      asistencia: { id: revision.asistenciaId, trabajadorId: dia.trabajadorId },
      documento: revision.id,
      fecha: dia.leido.dia.fecha,
      empresaId: operador.empresaId,
      ubicacion: dia.condicion,
    },
  );
}
