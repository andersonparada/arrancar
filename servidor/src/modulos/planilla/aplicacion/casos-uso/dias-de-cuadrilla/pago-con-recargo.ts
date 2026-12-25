import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CLASE_EN_DESCANSO } from '../../../dominio/datos-de-novedad.js';
import { noSePagaConRecargo, sinMinimoParaElDia } from '../../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import type { TarifaOrdinaria } from '../../../dominio/dias-de-cuadrilla/pago-aparte.js';
import * as recargo from '../../../dominio/dias-de-cuadrilla/pago-con-recargo.js';
import { Novedad } from '../../../dominio/novedad.js';
import { horasOrdinariasDelDia } from '../../../dominio/reglas-de-novedad.js';
import type { DependenciasDeAtencion } from './dependencias-de-dias.js';
import { descansosDelDia } from './leer-descansos.js';
import { horasDeLaRevision, tarifaPactada, type PagoHecho } from './pago-aparte.js';
import { crearNovedad, type PorPagar } from './pago-de-la-revision.js';

type PorRecargar = PorPagar & { horas: string | null };

/** Solo lo del día de descanso o asueto, una vez: ni medio asueto ni lo ya escrito a mano en «Novedades». */
async function exigirQueSePueda(dependencias: DependenciasDeAtencion, { revision, dia }: PorPagar): Promise<void> {
  if (revision.causa !== 'descanso_o_asueto') {
    throw noSePagaConRecargo('El recargo es para el trabajo en descanso o asueto.');
  }
  const { fecha } = dia.leido.dia;
  const condiciones = new Map([[dia.trabajadorId, dia.condicion]]);
  const descanso = (await descansosDelDia(dependencias, condiciones, fecha)).get(dia.trabajadorId);
  if (descanso === 'mas_de_medio_dia') {
    throw noSePagaConRecargo(
      'Fue medio asueto: la mañana se paga como día común y solo la tarde con recargo. Elija «Se pagó aparte».',
    );
  }
  if ((await dependencias.descansos.yaAnotado(dia.trabajadorId, fecha)).enNovedades) {
    throw noSePagaConRecargo('Ya está anotado a mano en «Novedades»: anule esa novedad o no lo pague dos veces.');
  }
}

/** El salario mínimo de la fecha por hora; la jornada parcial lo gana sobre la diurna. */
async function delMinimo(dependencias: DependenciasDeAtencion, { dia }: PorPagar, jornada: number) {
  const { fecha } = dia.leido.dia;
  const lugar = await dependencias.atencion.lugarDelMinimo(dia.trabajadorId, fecha);
  const diario =
    lugar &&
    (await dependencias.minimos.diario({ actividad: lugar.actividad, departamentos: [lugar.departamento], fecha }));
  const horas = dia.condicion.jornada === 'parcial' ? 800 : jornada;
  const minimo: TarifaOrdinaria | null = diario ? { centavos: aCentavos(diario), horas } : null;
  return { minimo, jornal: (lugar && tarifaPactada(lugar, jornada)[0]) ?? null };
}

/** Las horas anotadas de la persona o las que escribe la oficina, sin pasar de la jornada total máxima. */
async function horasAPagar(dependencias: DependenciasDeAtencion, porPagar: PorRecargar, anotadas: number) {
  const horas = porPagar.horas === null ? anotadas : aCentavos(porPagar.horas);
  const maxima = await dependencias.cifras.parametro('jornada_total_max_horas', porPagar.dia.leido.dia.fecha);
  if (horas <= 0 || horas > aCentavos(maxima.valor)) {
    throw noSePagaConRecargo(`Escriba las horas trabajadas: de 0.01 a ${deCentavos(aCentavos(maxima.valor))}.`);
  }
  return horas;
}

/** Lo anotado de la persona ese día, como lo necesita el cálculo de la hora. */
async function diaConRecargo(
  dependencias: DependenciasDeAtencion,
  porPagar: PorRecargar,
): Promise<recargo.DiaConRecargo> {
  const { dia, revision } = porPagar;
  const jornada = horasOrdinariasDelDia(dia.condicion.jornada, dia.condicion.horasSemanales);
  const asistencia = await dependencias.atencion.asistencia(revision.asistenciaId);
  const anotadas = horasDeLaRevision(porPagar, jornada);
  return {
    labores: asistencia.renglones,
    parte: asistencia.trabajada,
    conSueldo: asistencia.conSueldo,
    jornada,
    horas: await horasAPagar(dependencias, porPagar, anotadas),
    horasAnotadas: anotadas,
    horasExtraAparte: asistencia.horasExtra ?? 0,
    ...(await delMinimo(dependencias, porPagar, jornada)),
  };
}

async function novedadDelRecargo(
  dependencias: DependenciasDeAtencion,
  operador: Operador,
  { porPagar, horas, precio }: { porPagar: PorPagar; horas: number; precio: string },
): Promise<string> {
  const { revision, dia } = porPagar;
  const { enDescanso: conceptoId } = await dependencias.consultas.conceptosDelDia();
  const novedad = Novedad.delDiaDeCuadrilla(Identificador.desde(operador.empresaId), {
    localidadId: dia.condicion.localidadId,
    grupoDePagoId: dia.condicion.grupoDePagoId,
    trabajadorId: dia.trabajadorId,
    fecha: dia.leido.dia.fecha,
    conceptoId,
    clase: CLASE_EN_DESCANSO,
    cantidad: deCentavos(horas),
    precio,
    parteDelDia: null,
    parteGarantizada: null,
    asistenciaDelDiaId: revision.asistenciaId,
    documentoDeOrigenId: revision.id,
  });
  return crearNovedad(dependencias, novedad);
}

/** «Pagar con recargo»: convierte lo anotado en la novedad de sus horas, sin volver a escribirlo. */
export async function pagarConRecargo(
  dependencias: DependenciasDeAtencion,
  operador: Operador,
  porPagar: PorRecargar,
): Promise<PagoHecho> {
  await exigirQueSePueda(dependencias, porPagar);
  const delDia = await diaConRecargo(dependencias, porPagar);
  if (recargo.faltaUnDatoParaElRecargo(delDia)) {
    throw noSePagaConRecargo('Falta un precio, una cantidad o el jornal: complételo antes de pagar.');
  }
  const precio = recargo.horaParaElRecargo(delDia);
  if (precio === null) throw sinMinimoParaElDia();
  const novedadId = await novedadDelRecargo(dependencias, operador, { porPagar, horas: delDia.horas, precio });
  const aviso = {
    codigo: 'pago_sin_comprobar',
    mensaje: 'No se pudo comprobar si el pago alcanza lo que toca por ley: falta el salario mínimo de esa fecha.',
  };
  return { novedadId, bajoLoDeLey: false, avisos: delDia.minimo ? [] : [aviso] };
}
