import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { diaInvalido, personaConMasDeUnDia } from '../../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import { DIA_ENTERO } from '../../../dominio/dias-de-cuadrilla/partes-del-dia.js';
import { armarPlanDelDia, type PlanDeLaPersona } from '../../../dominio/dias-de-cuadrilla/plan-del-dia.js';
import type { PermisosDelDia, RespuestaDeDia, SolicitudDeDia } from '../../dto/dia-de-cuadrilla.dto.js';
import { fichasDelDia, type DiaConFichas } from './altas-del-dia.js';
import { avisosDelDia } from './avisos-del-dia.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import { escribirElDia } from './escribir-el-dia.js';
import { armarPersonas, leerPersonas, type FormasDelDia } from './leer-para-guardar.js';
import type { CuadrillaDelDia } from './revisar-el-dia.js';

export interface DiaAbierto {
  solicitud: SolicitudDeDia;
  permisos: PermisosDelDia;
  cuadrilla: CuadrillaDelDia;
  formas: FormasDelDia;
  diaId: string;
}

type Leido = Awaited<ReturnType<typeof leerPersonas>>;

/** Con lo ya anotado en otro lado, nadie pasa de un día por fecha (§6.6). */
function exigirTopeDeUnDia(planes: PlanDeLaPersona[], { registrado }: Leido): void {
  for (const { persona, partes, novedades } of planes) {
    if (!partes) continue;
    const pagados = novedades.reduce((n, { clase, cantidad }) => n + (clase === 'dias' ? cantidad : 0), 0);
    const yaTiene = registrado.get(persona.trabajadorId)?.dias ?? 0;
    if (yaTiene + Math.max(partes.trabajada, pagados) > DIA_ENTERO) {
      throw personaConMasDeUnDia(persona.nombre, yaTiene);
    }
  }
}

async function exigirElGrupo(
  { politicas }: DependenciasDeDias,
  operador: Operador,
  { leido, grupo }: { leido: Leido; grupo: string },
): Promise<void> {
  if ((await politicas.personasDeOtroGrupo(operador)) !== 'rechazar') return;
  const otra = [...leido.condiciones].find(([, condicion]) => condicion.grupoDePagoId !== grupo);
  if (otra) throw diaInvalido(`${leido.nombres.get(otra[0])?.nombre ?? 'Una persona'} cobra con otro grupo de pago.`);
}

async function planear(
  { cifras, politicas }: DependenciasDeDias,
  operador: Operador,
  { solicitud, personas, leido }: DiaAbierto & { personas: ReturnType<typeof armarPersonas>; leido: Leido },
): Promise<PlanDeLaPersona[]> {
  const maxima = await cifras.parametro('jornada_total_max_horas', solicitud.fecha);
  const tarjetas = solicitud.tarjetas.map(({ modoDeCantidad, totalDelGrupo }) => ({
    modoDeCantidad,
    totalDelGrupo: totalDelGrupo === null ? null : aCentavos(totalDelGrupo),
  }));
  return armarPlanDelDia(personas, tarjetas, {
    conceptos: { horasExtra: leido.conceptos.horasExtra },
    jornadaTotalMaxima: aCentavos(maxima.valor),
    repartoDeUnidades: await politicas.repartoDeUnidades(operador),
  });
}

/** Las planillas de la fecha se toman antes que las personas, como en PL-CU; las nuevas cobran con el grupo del día. */
async function tomarPlanillas({ consultas, jornadas }: DependenciasDeDias, { solicitud, cuadrilla }: DiaAbierto) {
  const ids = solicitud.personas.flatMap(({ trabajadorId }) => trabajadorId ?? []);
  const antes = await consultas.condiciones(ids, solicitud.fecha);
  const grupos = new Set([...antes.values()].map(({ grupoDePagoId }) => grupoDePagoId));
  if (ids.length < solicitud.personas.length) grupos.add(cuadrilla.grupoDePagoId);
  return jornadas.planillasDeLaFecha([...grupos], solicitud.fecha);
}

async function leerElDia(dependencias: DependenciasDeDias, operador: Operador, dia: DiaAbierto) {
  const planillas = await tomarPlanillas(dependencias, dia);
  const fichas: DiaConFichas = await fichasDelDia(dependencias, operador, dia);
  const leido = await leerPersonas(dependencias, operador, fichas.escrito);
  await exigirElGrupo(dependencias, operador, { leido, grupo: dia.cuadrilla.grupoDePagoId });
  const personas = armarPersonas(fichas.escrito, dia.formas, leido);
  const planes = await planear(dependencias, operador, { ...dia, personas, leido });
  exigirTopeDeUnDia(planes, leido);
  return { planillas, fichas, leido, planes };
}

/** Toma las planillas, da de alta a las personas nuevas, toma a todas, reparte y escribe cada tabla de una vez. */
export async function anotarElDia(
  dependencias: DependenciasDeDias,
  operador: Operador,
  dia: DiaAbierto,
): Promise<RespuestaDeDia> {
  const { solicitud, cuadrilla, formas, diaId } = dia;
  const { planillas, fichas, leido, planes } = await leerElDia(dependencias, operador, dia);
  const { localidadId, fecha } = solicitud;
  const { grupoDePagoId } = cuadrilla;
  const deLasFilas = { empresaId: operador.empresaId, diaId, localidadId, grupoDePagoId };
  const { condiciones } = leido;
  const datos = { escrito: fichas.escrito, dia: deLasFilas, formas, condiciones, altas: fichas.altas };
  await escribirElDia(dependencias, planes, datos);
  const paraAvisar = { planes, condiciones, planillas, fecha, grupoDelDia: grupoDePagoId };
  const { posiblesDuplicados } = fichas;
  const avisos = await avisosDelDia(dependencias, operador, { ...paraAvisar, posiblesDuplicados });
  return { diaId, version: 1, avisos, labores: [] };
}
