import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  exigirQueSePagueComoExtra,
  precioDeLasHorasQueEsperan,
} from '../../../dominio/dias-de-cuadrilla/atencion-de-revision.js';
import type { NovedadDelPlan } from '../../../dominio/dias-de-cuadrilla/novedades-de-la-persona.js';
import { novedadNoSirveParaLaRevision } from '../../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import type { DatosDeNovedad } from '../../../dominio/datos-de-novedad.js';
import { Novedad } from '../../../dominio/novedad.js';
import {
  exigirConceptoDeLaClase,
  exigirPeriodoDeLaPrestacion,
  horasOrdinariasDelDia,
} from '../../../dominio/reglas-de-novedad.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { RevisionGuardada } from '../../puertos/puertos-de-correccion-de-dias.js';
import type { DiaDeLaOficina } from './cambio-de-la-oficina.js';
import type { DependenciasDeAtencion } from './dependencias-de-dias.js';
import { novedadDelDia } from './novedad-del-dia.js';

/** Con qué se paga aparte: una novedad que ya existe, o el monto que se escribe ahora. */
export type PagoAparte = { novedadId: string } | { conceptoId: string; monto: string };

export interface PorPagar {
  revision: RevisionGuardada;
  dia: DiaDeLaOficina;
}

/** Las labores por hora de la persona, en el orden de sus tarjetas. */
function laboresDe({ dia, revision }: PorPagar) {
  const { tarjetas, renglones } = dia.leido.detalle;
  const orden = new Map(tarjetas.map((t) => [t.id, t.orden]));
  return renglones
    .filter((r) => r.asistenciaId === revision.asistenciaId)
    .sort((a, b) => orden.get(a.tarjetaId)! - orden.get(b.tarjetaId)!)
    .map((r) => ({ ...r, horas: r.horas === null ? null : aCentavos(r.horas) }));
}

async function crear(dependencias: DependenciasDeAtencion, novedad: Novedad): Promise<string> {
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
  const jornada = horasOrdinariasDelDia(dia.condicion.jornada, dia.condicion.horasSemanales);
  const precio = precioDeLasHorasQueEsperan(laboresDe(porPagar), { jornada, esperan });
  const { horasExtra } = await dependencias.consultas.conceptosDelDia();
  return crear(dependencias, novedadDeExtra(operador, porPagar, { conceptoId: horasExtra, cantidad: esperan, precio }));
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

/** Debe ser un monto vigente de la persona, anotado a mano y sin usar en otra revisión. */
async function existente(
  dependencias: DependenciasDeAtencion,
  novedadId: string,
  dia: DiaDeLaOficina,
): Promise<string> {
  const novedad = await dependencias.novedades.buscar(Identificador.desde(novedadId));
  const datos = novedad?.instantanea();
  const sirve =
    datos?.clase === 'monto' &&
    datos.estado === 'vigente' &&
    datos.origen === 'manual' &&
    datos.trabajadorId === dia.trabajadorId &&
    !(await dependencias.atencion.novedadYaUsada(novedadId));
  if (!sirve) throw novedadNoSirveParaLaRevision(dia.nombre);
  return novedadId;
}

async function exigirConcepto(dependencias: DependenciasDeAtencion, conceptoId: string): Promise<void> {
  const concepto = await dependencias.conceptos.concepto(conceptoId);
  if (!concepto) throw new RecursoNoEncontrado('El concepto');
  exigirConceptoDeLaClase('monto', concepto);
  exigirPeriodoDeLaPrestacion({ periodoDePrestacion: null } as DatosDeNovedad, concepto);
}

/** «Se pagó aparte»: señala el monto que ya existe o lo crea en la misma transacción. */
export async function pagarAparte(
  dependencias: DependenciasDeAtencion,
  operador: Operador,
  { pago, revision, dia }: PorPagar & { pago: PagoAparte },
): Promise<string> {
  if ('novedadId' in pago) return existente(dependencias, pago.novedadId, dia);
  await exigirConcepto(dependencias, pago.conceptoId);
  const { localidadId, grupoDePagoId } = dia.condicion;
  const novedad = Novedad.montoDeUnaRevision(Identificador.desde(operador.empresaId), {
    trabajadorId: dia.trabajadorId,
    localidadId,
    grupoDePagoId,
    fecha: dia.leido.dia.fecha,
    conceptoId: pago.conceptoId,
    monto: pago.monto,
    asistenciaDelDiaId: revision.asistenciaId,
    documentoDeOrigenId: revision.id,
  });
  return crear(dependencias, novedad);
}
