import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { diaInvalido, personaConMasDeUnDia } from '../../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import { DIA_ENTERO } from '../../../dominio/dias-de-cuadrilla/partes-del-dia.js';
import { armarPlanDelDia, type PlanDeLaPersona } from '../../../dominio/dias-de-cuadrilla/plan-del-dia.js';
import type { PermisosDelDia, RespuestaDeDia, SolicitudDeDia } from '../../dto/dia-de-cuadrilla.dto.js';
import type { FilaDeTarjeta } from '../../puertos/puertos-de-dias.js';
import { fichasDelDia, type DiaConFichas } from './altas-del-dia.js';
import { avisosDelDia } from './avisos-del-dia.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import { escribirElDia } from './escribir-el-dia.js';
import { conLoQueCabeEnLaSemana } from './horas-de-la-semana.js';
import { estimarElDia } from './estimar-el-dia.js';
import * as siembras from './labores-en-siembras.js';
import { filasDeLaPersona, filasDeTarjetas, type DatosDeLasFilas } from './filas-del-dia.js';
import { armarPersonas, leerPersonas, type FormasDelDia } from './leer-para-guardar.js';
import type { CuadrillaDelDia } from './revisar-el-dia.js';

export interface DiaAbierto {
  solicitud: SolicitudDeDia;
  permisos: PermisosDelDia;
  cuadrilla: CuadrillaDelDia;
  formas: FormasDelDia;
  diaId: string;
  /** Al corregir, quienes ya estaban: el grupo de pago no se les vuelve a exigir. */
  yaEstaban?: ReadonlySet<string>;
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
  { leido, grupo, yaEstaban }: { leido: Leido; grupo: string; yaEstaban: ReadonlySet<string> },
): Promise<void> {
  if ((await politicas.personasDeOtroGrupo(operador)) !== 'rechazar') return;
  const otra = [...leido.condiciones].find(
    ([id, condicion]) => condicion.grupoDePagoId !== grupo && !yaEstaban.has(id),
  );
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
export async function tomarPlanillas(
  { consultas, jornadas }: DependenciasDeDias,
  { ids, fecha, grupoDelDia }: { ids: string[]; fecha: string; grupoDelDia: string | null },
) {
  const antes = await consultas.condiciones(ids, fecha);
  const grupos = new Set([...antes.values()].map(({ grupoDePagoId }) => grupoDePagoId));
  if (grupoDelDia !== null) grupos.add(grupoDelDia);
  return jornadas.planillasDeLaFecha([...grupos], fecha);
}

function deLasPlanillas({ solicitud, cuadrilla }: DiaAbierto) {
  const ids = solicitud.personas.flatMap(({ trabajadorId }) => trabajadorId ?? []);
  const grupoDelDia = ids.length < solicitud.personas.length ? cuadrilla.grupoDePagoId : null;
  return { ids, fecha: solicitud.fecha, grupoDelDia };
}

/** Toma las planillas, da de alta a las personas nuevas, toma a todas y reparte su día, sin escribir nada todavía. */
export async function planearElDia(dependencias: DependenciasDeDias, operador: Operador, dia: DiaAbierto) {
  siembras.exigirLugares(dia.solicitud, dia.formas);
  const planillas = await tomarPlanillas(dependencias, deLasPlanillas(dia));
  const fichas: DiaConFichas = await fichasDelDia(dependencias, operador, dia);
  const escrito = { ...fichas.escrito, sinDia: dia.diaId };
  const leido = await leerPersonas(dependencias, operador, escrito);
  const yaEstaban = dia.yaEstaban ?? new Set<string>();
  await exigirElGrupo(dependencias, operador, { leido, grupo: dia.cuadrilla.grupoDePagoId, yaEstaban });
  const porHoraSoloMinimo =
    !!fichas.escrito.horasDelDiaCorto && (await dependencias.delDiaCorto.porHoraSoloMinimo(operador));
  const armadas = armarPersonas(fichas.escrito, dia.formas, { ...leido, porHoraSoloMinimo });
  const semana = { personas: armadas, condiciones: leido.condiciones, fecha: dia.solicitud.fecha };
  const personas = await conLoQueCabeEnLaSemana(dependencias, operador, semana);
  const planes = await planear(dependencias, operador, { ...dia, personas, leido });
  exigirTopeDeUnDia(planes, leido);
  const porEstimar = { fecha: dia.solicitud.fecha, planes, condiciones: leido.condiciones, formas: dia.formas.formas };
  const estimados = await estimarElDia(dependencias, operador, porEstimar);
  return { planillas, fichas, leido, planes, estimados };
}

/** Los datos de los que salen las filas del día. */
export function datosDeLasFilas(
  operador: Operador,
  { solicitud, cuadrilla, formas, diaId }: DiaAbierto,
  { fichas, leido, estimados }: Awaited<ReturnType<typeof planearElDia>>,
): DatosDeLasFilas {
  const { localidadId } = solicitud;
  const dia = { empresaId: operador.empresaId, diaId, localidadId, grupoDePagoId: cuadrilla.grupoDePagoId };
  const { escrito, altas } = fichas;
  return { escrito, dia, formas, condiciones: leido.condiciones, altas, estimados };
}

function registrarEnCultivos(
  dependencias: DependenciasDeDias,
  operador: Operador,
  { dia, tarjetas, gente }: { dia: DiaAbierto; tarjetas: FilaDeTarjeta[]; gente: siembras.GenteDeLasTarjetas },
) {
  const { fecha, localidadId } = dia.solicitud;
  const orden = { diaId: dia.diaId, fecha, localidadId, cambiarGente: [], retirar: [] };
  const nuevas = siembras.porRegistrar(tarjetas, { formas: dia.formas, gente });
  return siembras.enviarACultivos(dependencias, operador, { ...orden, tarjetas: nuevas });
}

/** Lo del envío que los avisos necesitan. */
const delEnvio = ({ fecha, cuadrillaId, horasDelDiaCorto = null }: SolicitudDeDia) => ({
  fecha,
  cuadrillaId,
  horasDelDiaCorto,
});

/** Anota el día entero: cada tabla se escribe de una vez. */
export async function anotarElDia(
  dependencias: DependenciasDeDias,
  operador: Operador,
  dia: DiaAbierto,
): Promise<RespuestaDeDia> {
  const plan = await planearElDia(dependencias, operador, dia);
  const datos = datosDeLasFilas(operador, dia, plan);
  const tarjetas = filasDeTarjetas(datos);
  const filas = plan.planes.map((p) => filasDeLaPersona(p, tarjetas, datos));
  await siembras.ponerTextos(dependencias, operador, { tarjetas, fecha: dia.solicitud.fecha });
  await escribirElDia(dependencias, { tarjetas, filas });
  const gente = { renglones: filas.flatMap((f) => f.renglones), nombres: plan.leido.nombres };
  const enCultivos = await registrarEnCultivos(dependencias, operador, { dia, tarjetas, gente });
  const avisos = await avisosDelDia(dependencias, operador, {
    planes: plan.planes,
    condiciones: plan.leido.condiciones,
    planillas: plan.planillas,
    ...delEnvio(dia.solicitud),
    grupoDelDia: dia.cuadrilla.grupoDePagoId,
    posiblesDuplicados: plan.fichas.posiblesDuplicados,
    sinSiembra: siembras.trabajoSinSiembra(dia.solicitud, dia.formas),
  });
  return { diaId: dia.diaId, version: 1, avisos: [...avisos, ...enCultivos.avisos], labores: enCultivos.labores };
}
