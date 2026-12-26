import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import * as errores from '../../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import { exigirEnvioCoherente } from '../../../dominio/dias-de-cuadrilla/forma-del-envio.js';
import type { PermisosDelDia, SolicitudDeDia } from '../../dto/dia-de-cuadrilla.dto.js';
import type { SolicitudDeCorreccionDeDia } from '../../dto/dia-guardado.dto.js';
import { cuadrillaExistente } from '../cuadrillas/dependencias-de-cuadrillas.js';
import { datosDeLasFilas, planearElDia, type DiaAbierto } from './anotar-el-dia.js';
import type { DependenciasDeCorreccion } from './dependencias-de-dias.js';
import * as cambiar from './dia-por-cambiar.js';
import { compararElDia } from './escribir-la-correccion.js';
import { exigirHorario } from './horario-del-dia.js';
import { leerFormas } from './leer-para-guardar.js';

export interface PeticionDeCorreccionDeDia {
  diaId: string;
  solicitud: SolicitudDeCorreccionDeDia;
  permisos: PermisosDelDia;
}

/** La corrección vista como un envío del mismo día: cuadrilla, finca y fecha son las que ya tiene. */
function comoEnvio({ dia }: cambiar.DiaLeido, solicitud: SolicitudDeCorreccionDeDia): SolicitudDeDia {
  const { version, motivo, ...contenido } = solicitud;
  const { cuadrillaId, localidadId, fecha } = dia;
  return { ...contenido, cuadrillaId, localidadId, fecha };
}

/** Con qué horario se anotó el día: es el que manda al corregirlo. */
const horarioGuardado = ({ dia, detalle }: cambiar.DiaLeido) => ({
  horas: dia.horasDelDiaCorto,
  dijoElSabado: detalle.asistencias.some(
    (a) => a.causaDelDiaIncompleto === 'horario_normal' && a.parteDeLaJornada === null,
  ),
});

async function abrir(
  dependencias: DependenciasDeCorreccion,
  operador: Operador,
  { leido, peticion }: { leido: cambiar.DiaLeido; peticion: PeticionDeCorreccionDeDia },
): Promise<DiaAbierto> {
  const { solicitud, permisos } = peticion;
  const envio = comoEnvio(leido, solicitud);
  exigirEnvioCoherente(envio);
  const cuadrilla = await cuadrillaExistente(dependencias.cuadrillas, leido.dia.cuadrillaId);
  await exigirHorario(dependencias, operador, { solicitud: envio, permisos, guardado: horarioGuardado(leido) });
  const { grupoDePagoId, id: diaId } = leido.dia;
  const delDia = new Set(leido.detalle.tarjetas.map(({ formaDeLaborId }) => formaDeLaborId));
  return {
    solicitud: envio,
    permisos,
    cuadrilla: { ...cuadrilla.instantanea(), grupoDePagoId },
    formas: await leerFormas(dependencias, envio, delDia),
    diaId,
    yaEstaban: new Set(leido.detalle.asistencias.map(({ trabajadorId }) => trabajadorId)),
  };
}

/** Toma el día, las planillas y las personas, y compara lo escrito con lo guardado, sin escribir todavía. */
export async function prepararCorreccion(
  dependencias: DependenciasDeCorreccion,
  operador: Operador,
  peticion: PeticionDeCorreccionDeDia,
) {
  const leido = await cambiar.diaParaCambiar(dependencias, peticion.diaId);
  if (leido.dia.version !== peticion.solicitud.version) throw errores.diaCambiado();
  const ids = peticion.solicitud.personas.flatMap(({ trabajadorId }) => trabajadorId ?? []);
  // Cuentan también las planillas de quienes se quitan, que el plan (solo lo enviado) no ve.
  const { planillas, pagos } = await cambiar.tomarAlDia(dependencias, leido, ids);
  const abierto = await abrir(dependencias, operador, { leido, peticion });
  const plan = await planearElDia(dependencias, operador, abierto);
  const enPlanilla = cambiar.enPlanillaPorPersona(leido, pagos);
  const datos = datosDeLasFilas(operador, abierto, plan);
  const comparado = { planes: plan.planes, datos, enPlanilla: new Set(enPlanilla.keys()) };
  const cambios = compararElDia(leido, comparado);
  cambiar.exigirSinPlanilla(leido, { tomadas: cambios.personas.tomadas, enPlanilla });
  return { leido, abierto, plan, planillas, pagos, enPlanilla, cambios };
}

export type CorreccionPreparada = Awaited<ReturnType<typeof prepararCorreccion>>;
