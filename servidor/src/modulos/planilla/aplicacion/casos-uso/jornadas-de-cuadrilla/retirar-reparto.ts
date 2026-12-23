import {
  JornadaEnPlanillaCalculada,
  JornadaEnPlanillaCerrada,
  RepartoFueraDeAlcance,
} from '../../../dominio/cuadrillas/errores-de-jornada.js';
import type { JornadaDeCuadrilla } from '../../../dominio/cuadrillas/jornada-de-cuadrilla.js';
import { pagaElDia, pagaLaTarea } from '../../../dominio/cuadrillas/pago-del-asistente.js';
import type { AsistenteGuardado } from '../../puertos/puertos-de-reparto.js';
import type { DependenciasDeJornadas } from './dependencias-de-jornadas.js';

const novedadesDe = ({ sePagaPor }: AsistenteGuardado) => Number(pagaElDia(sePagaPor)) + Number(pagaLaTarea(sePagaPor));

/**
 * Con su pago en una planilla calculada o aprobada, una jornada no se corrige, anula ni vuelve a repartir.
 * @throws JornadaEnPlanillaCalculada o JornadaEnPlanillaCerrada
 */
export async function exigirPagoLibre(
  { consultas }: DependenciasDeJornadas,
  jornada: JornadaDeCuadrilla,
): Promise<void> {
  const estado = (await consultas.repartosEnPlanilla([jornada.id.valor])).get(jornada.id.valor) ?? 'libre';
  if (estado === 'cerrada') throw new JornadaEnPlanillaCerrada();
  if (estado === 'calculada') throw new JornadaEnPlanillaCalculada();
}

/**
 * Una jornada repartida tiene tantos asistentes vigentes como personas: si el usuario ve menos, hay alguien fuera de su
 * alcance (también quien cobra con su sueldo, que no deja novedad).
 * @throws RepartoFueraDeAlcance
 */
async function exigirQueVeaATodas({ consultas }: DependenciasDeJornadas, jornada: JornadaDeCuadrilla): Promise<void> {
  const { repartidaEn, personas } = jornada.instantanea();
  if (repartidaEn === null) return;
  if ((await consultas.asistentes(jornada.id.valor)).length < personas) throw new RepartoFueraDeAlcance();
}

/**
 * Anula las novedades del reparto vigente y retira a sus asistentes, sin borrar nada. Antes espera a quien esté
 * calculando las planillas que las cubren.
 * @throws JornadaEnPlanillaCalculada, JornadaEnPlanillaCerrada o RepartoFueraDeAlcance
 */
export async function retirarReparto(dependencias: DependenciasDeJornadas, jornada: JornadaDeCuadrilla): Promise<void> {
  const { reparto, consultas } = dependencias;
  const id = jornada.id.valor;
  const { grupoDePagoId, fecha } = jornada.instantanea();
  const grupos = new Set(await reparto.gruposDeSusNovedades(id));
  if (grupoDePagoId !== null) grupos.add(grupoDePagoId);
  await consultas.planillasDeLaFecha([...grupos], fecha);
  await exigirPagoLibre(dependencias, jornada);
  await exigirQueVeaATodas(dependencias, jornada);
  const esperadas = (await reparto.asistentesVigentes(id)).reduce((suma, a) => suma + novedadesDe(a), 0);
  if ((await reparto.anularNovedades(id)) !== esperadas) {
    await exigirPagoLibre(dependencias, jornada);
    throw new RepartoFueraDeAlcance();
  }
  await reparto.retirar(id);
}
