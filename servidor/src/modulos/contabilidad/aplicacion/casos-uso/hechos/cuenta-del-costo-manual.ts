/**
 * De qué cuenta sale la contrapartida de un costo manual de un activo del balance (CT-ORI-l y CT-ORI-v): al anular, de la
 * partida que registró el costo raíz, aunque el enlace de la procedencia haya cambiado; y de un año anterior cuyo gasto
 * o ingreso fue a resultados, de los ajustes de ejercicios anteriores.
 */
import { ejercicioDe, fechaDelCostoRaiz, type CostoConFechaPropia } from '../../../dominio/hechos/costo-con-fecha.js';
import { registraLaSalida } from '../../../dominio/hechos/movimientos-de-la-linea.js';
import type { EventoParaRegla, LineaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import { origenDelRegistro } from '../../../dominio/hechos/reglas/activos-fijos-costos.js';
import type { Partida } from '../../../dominio/partida.js';
import { CuentasSegunElOrigen } from './cuentas-segun-el-origen.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { esDeResultados } from './vuelta-de-costo-manual.js';

const AJUSTES = 'ajustes_de_ejercicios_anteriores';

interface RegistroDelCosto {
  evento?: EventoParaRegla;
  /** La vigente que ese evento asentó; sin ella (anterior al inicio, reversada o con error), manda el enlace de hoy. */
  partida?: Partida;
}

async function registroDelCosto(
  { pendientes, origenes }: DependenciasDeHechos,
  { salida, clave }: NonNullable<CostoConFechaPropia['raiz']>,
): Promise<RegistroDelCosto> {
  const eventos = (await pendientes.conDato([salida.evento], salida))
    .map(({ evento }) => evento)
    .filter((evento) => registraLaSalida(evento, clave));
  for (const evento of eventos) {
    const vigentes = await origenes.vigentesDe(origenDelRegistro(evento));
    const partida = vigentes.find((una) => una.instantanea().hechoEventoId === evento.id);
    if (partida) return { evento, partida };
  }
  return { evento: eventos.at(-1) };
}

/** La línea con la cuenta que esa procedencia tuvo en la partida; sin línea suya, queda como está. */
async function conLaCuentaDelRegistro(
  dependencias: DependenciasDeHechos,
  linea: LineaPlanificada,
  partida: Partida | undefined,
): Promise<LineaPlanificada> {
  if (!partida) return linea;
  const opciones = { conLaCuentaOriginal: true, soloLaMismaFuncion: true };
  const [original] = await new CuentasSegunElOrigen(dependencias).completar([linea], [partida], opciones);
  return original!;
}

/** La cuenta de ajustes que abonó el registro, solo si el costo ya era de un año anterior al de esa partida. */
function ajustesDelRegistro(partida: Partida | undefined, ejercicio: number): string | undefined {
  if (!partida || ejercicio >= partida.ejercicio) return undefined;
  return partida.lineas.find(({ rol }) => rol === AJUSTES)?.cuentaId;
}

export const aAjustes = ({ debe, haber }: LineaPlanificada, cuentaId?: string): LineaPlanificada => ({
  rol: AJUSTES,
  debe,
  haber,
  ...(cuentaId && { cuentaId }),
});

export interface Contrapartida {
  linea: LineaPlanificada;
  vaAAjustes: boolean;
}

/**
 * La contrapartida tal como debe asentarse en una partida de `anio`. Al anular manda el año del registro del costo raíz;
 * sin él (o al registrar), la fecha del propio costo.
 * @throws FaltaEnlace si no hay partida que dé la cuenta y falta el enlace.
 */
export async function contrapartidaDelCosto(
  dependencias: DependenciasDeHechos,
  linea: LineaPlanificada,
  anio: number,
): Promise<Contrapartida> {
  const { fechaDelCosto, raiz } = linea.costoConFecha!;
  const { evento, partida } = raiz ? await registroDelCosto(dependencias, raiz) : ({} as RegistroDelCosto);
  const ejercicio = ejercicioDe(evento ? fechaDelCostoRaiz(evento, raiz!.clave) : fechaDelCosto);
  const original = await conLaCuentaDelRegistro(dependencias, linea, partida);
  const ajustes = ajustesDelRegistro(partida, ejercicio);
  // Sin línea de su procedencia en el registro y con una de ajustes, el costo se abonó allí.
  const estabaEnAjustes = !original.cuentaId && !!ajustes;
  const vaAAjustes = ejercicio < anio && (estabaEnAjustes || (await esDeResultados(dependencias, original)));
  return { linea: vaAAjustes ? aAjustes(original, ajustes) : original, vaAAjustes };
}
