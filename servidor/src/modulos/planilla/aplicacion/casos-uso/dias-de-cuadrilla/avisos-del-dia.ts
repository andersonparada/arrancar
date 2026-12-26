import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { esJornadaAntigua } from '../../../dominio/cuadrillas/jornada-antigua.js';
import type { PlanDeLaPersona } from '../../../dominio/dias-de-cuadrilla/plan-del-dia.js';
import { diaDeLaSemana } from '../../../../core/calendario/dominio/fecha-iso.js';
import { fechaLegible } from '../../../dominio/relato-de-precios.js';
import type { AvisoDelDia } from '../../dto/dia-de-cuadrilla.dto.js';
import type { PlanillaDeLaFecha } from '../../puertos/puertos-de-cuadrillas.js';
import type { CondicionDelDia } from '../../puertos/puertos-de-dias.js';
import { avisosDePendientes } from './avisos-de-pendientes.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import type { TrabajoSinSiembra } from './labores-en-siembras.js';

export interface DatosDeLosAvisos {
  planes: PlanDeLaPersona[];
  /** Los que se parecen a alguien que ya estaba registrado. */
  posiblesDuplicados: string[];
  condiciones: Map<string, CondicionDelDia>;
  planillas: PlanillaDeLaFecha[];
  /** Al corregir sin anotar nada nuevo: con la planilla cerrada no hay nada que pagar aparte. */
  soloQuita?: boolean;
  grupoDelDia: string;
  fecha: string;
  /** Lo anotado sin siembra que puede estar ya en Cultivos. */
  sinSiembra: TrabajoSinSiembra | null;
}

const SABADO = 6;

const enumerar = (textos: string[]) => textos.join(', ');

const PAGO_APARTE = {
  codigo: 'se_pagara_aparte',
  mensaje: 'Esto se pagará aparte, en otra planilla: la de esa fecha ya está cerrada.',
};

const YA_NO_SE_PAGA = {
  codigo: 'ya_no_se_pagara',
  mensaje: 'La planilla de esa fecha ya está cerrada: lo que quitó no estaba en ella y ya no se pagará.',
};

/** Lo que conviene saber de las planillas de esa fecha al anotar o cambiar algo. */
export function avisosDePlanillas({
  planillas,
  soloQuita,
}: Pick<DatosDeLosAvisos, 'planillas' | 'soloQuita'>): AvisoDelDia[] {
  const estados = new Set(planillas.map(({ estado }) => estado));
  const avisos: AvisoDelDia[] = [];
  if (estados.has('calculada')) {
    const mensaje = 'La planilla de esa fecha ya está calculada: avise a la oficina para que la calcule de nuevo.';
    avisos.push({ codigo: 'planilla_por_recalcular', mensaje });
  }
  if (estados.has('aprobada') || estados.has('pagada')) avisos.push(soloQuita ? YA_NO_SE_PAGA : PAGO_APARTE);
  return avisos;
}

async function deAtraso(
  { reloj, politicas }: DependenciasDeDias,
  operador: Operador,
  fecha: string,
): Promise<AvisoDelDia[]> {
  const hoy = await reloj.hoy(operador);
  if (!esJornadaAntigua(fecha, hoy, await politicas.diasParaAvisarJornadaAntigua(operador))) return [];
  const dias = Math.round((Date.parse(hoy) - Date.parse(fecha)) / 86_400_000);
  return [{ codigo: 'dia_atrasado', mensaje: `Está anotando un día de hace ${dias} días.` }];
}

const presentesDe = (planes: PlanDeLaPersona[]) =>
  planes.map(({ persona }) => persona).filter(({ situacion }) => situacion === 'presente');

/** Quien vino teniendo anotada una ausencia: alguien se equivocó, en el día o en la ausencia. */
async function deAusencias(
  { consultas }: DependenciasDeDias,
  { planes, fecha }: DatosDeLosAvisos,
): Promise<AvisoDelDia[]> {
  const presentes = presentesDe(planes);
  const ausentes = await consultas.conAusencia(
    presentes.map(({ trabajadorId }) => trabajadorId),
    fecha,
  );
  return presentes
    .filter(({ trabajadorId }) => ausentes.has(trabajadorId))
    .map(({ nombre }) => ({
      codigo: 'asistente_con_ausencia',
      mensaje: `${nombre} tiene anotada una ausencia ese día (vacaciones, permiso o suspensión). Revise si vino.`,
    }));
}

function deDuplicados({ planes, posiblesDuplicados }: DatosDeLosAvisos): AvisoDelDia[] {
  const parecidos = new Set(posiblesDuplicados);
  return planes
    .filter(({ persona }) => parecidos.has(persona.trabajadorId))
    .map(({ persona }) => ({
      codigo: 'posible_duplicado',
      mensaje: `Puede que ${persona.nombre} ya estuviera registrado: pida a la oficina que lo revise.`,
    }));
}

async function deTareas(
  { consultas }: DependenciasDeDias,
  { planes, fecha }: DatosDeLosAvisos,
): Promise<AvisoDelDia[]> {
  const presentes = presentesDe(planes);
  const aMano = await consultas.unidadesAMano(
    presentes.map(({ trabajadorId }) => trabajadorId),
    fecha,
  );
  return presentes.flatMap(({ trabajadorId, nombre }) => {
    const cantidad = aMano.get(trabajadorId);
    const mensaje = `La oficina ya le anotó ${Number(cantidad)} unidades a ${nombre} ese día. Revise que no sean las mismas.`;
    return cantidad ? [{ codigo: 'tareas_en_novedades', mensaje }] : [];
  });
}

/** El finiquito ya aprobado no toma este día: se guarda igual, porque el trabajo se hizo, y se avisa (§1.2). */
async function deFiniquitos(
  { consultas }: DependenciasDeDias,
  { planes, fecha }: DatosDeLosAvisos,
): Promise<AvisoDelDia[]> {
  const presentes = presentesDe(planes);
  const liquidados = await consultas.conFiniquitoAprobado(
    presentes.map(({ trabajadorId }) => trabajadorId),
    fecha,
  );
  return presentes
    .filter(({ trabajadorId }) => liquidados.has(trabajadorId))
    .map(({ nombre }) => ({
      codigo: 'finiquito_aprobado',
      mensaje: `${nombre} ya tiene aprobado su finiquito: lo que se anote de ese día no entra en él. Avise a la oficina.`,
    }));
}

/** Qué pasa si es el mismo trabajo y nadie lo corrige. */
const consecuencia = (vaALaBolsa: boolean, objeto: string): string =>
  vaALaBolsa
    ? `para que anule ${objeto} en Cultivos antes de repartir la bolsa, o las siembras lo recibirán dos veces.`
    : 'para que lo revise: la contabilidad lo tendría dos veces, por Cultivos y por la planilla.';

/**
 * El mismo día anotado en Cultivos con sus jornales y aquí sin siembra: como trabajo común llegaría dos veces a las
 * siembras al repartir la bolsa, y con una labor sin destino quedaría dos veces en la contabilidad. Se paga igual; lo
 * resuelve la oficina. Sin dinero.
 */
async function deJornalesEnCultivos(
  { cultivos }: DependenciasDeDias,
  operador: Operador,
  { sinSiembra, fecha }: DatosDeLosAvisos,
): Promise<AvisoDelDia[]> {
  if (sinSiembra === null || !(await cultivos.activo(operador))) return [];
  const { localidadId, vaALaBolsa } = sinSiembra;
  const labores = await cultivos.jornalesAnotados(operador, { localidadId, fecha });
  if (labores.length === 0) return [];
  const [sujeto, objeto] = labores.length === 1 ? ['labor', 'esa labor'] : ['labores', 'esas labores'];
  const mensaje =
    `El ${fechaLegible(fecha)} ya tiene jornales anotados en Cultivos en esta finca (${sujeto} ${enumerar(labores)}). ` +
    'Lo de aquí se guardó y se paga igual; si es el mismo trabajo, avise a la oficina ' +
    consecuencia(vaALaBolsa, objeto!);
  return [{ codigo: 'jornales_ya_anotados_en_cultivos', mensaje }];
}

/** Un sábado en que todos pidieron salir antes se le dice a la oficina: repetido, ya es costumbre (§6.4). */
function deTodosSalieronAntes({ planes, fecha }: DatosDeLosAvisos): AvisoDelDia[] {
  const presentes = presentesDe(planes);
  const todos = presentes.length > 0 && presentes.every(({ causa }) => causa === 'acordado');
  if (!todos || diaDeLaSemana(fecha) !== SABADO) return [];
  const mensaje =
    'Es sábado y todos pidieron salir antes. Avise a la oficina: si se repite, quizá ya es costumbre y el sábado se debe completo.';
  return [{ codigo: 'todos_pidieron_salir_antes', mensaje }];
}

/** Lo que conviene saber y no detiene el guardado (§9.3). */
export async function avisosDelDia(
  dependencias: DependenciasDeDias,
  operador: Operador,
  datos: DatosDeLosAvisos,
): Promise<AvisoDelDia[]> {
  const deOtroGrupo = datos.planes
    .map(({ persona }) => persona)
    .filter(({ trabajadorId }) => datos.condiciones.get(trabajadorId)!.grupoDePagoId !== datos.grupoDelDia)
    .map(({ nombre }) => ({ codigo: 'de_otro_grupo', mensaje: `${nombre} cobra con otro grupo de pago.` }));
  return [
    ...avisosDePendientes(datos.planes),
    ...deTodosSalieronAntes(datos),
    ...(await deFiniquitos(dependencias, datos)),
    ...(await deAusencias(dependencias, datos)),
    ...deDuplicados(datos),
    ...deOtroGrupo,
    ...avisosDePlanillas(datos),
    ...(await deJornalesEnCultivos(dependencias, operador, datos)),
    ...(await deAtraso(dependencias, operador, datos.fecha)),
    ...(await deTareas(dependencias, datos)),
  ];
}
