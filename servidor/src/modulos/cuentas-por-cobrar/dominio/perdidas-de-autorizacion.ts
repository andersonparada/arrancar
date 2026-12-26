/**
 * VU-P8: cuándo cada persona dejó de poder autorizar. Recorre la auditoría del cambio más nuevo al más viejo y, por
 * cada transacción, compara lo que podía antes y después. No cuentan el superacceso ni, al bloquear, quien pide.
 */
import { DIAS_DE_BLOQUEO_DE_AUTOAPROBACION } from './acciones-autorizables.js';
import type { Bloqueo } from './textos-de-quien-autoriza.js';
import { datosDe, deshacer, type CambioDeAcceso, type Dato, type Interes } from './cambios-de-acceso.js';
import {
  DUDA,
  NO,
  SI,
  estadoDeHoy,
  podia,
  tenia,
  type Certeza,
  type EstadoDeAccesos,
  type PersonaHoy,
  type RolHoy,
} from './estado-de-accesos.js';

/** Alguien que dejó de poder autorizar una acción. */
export interface PerdidaDeAcceso {
  usuarioId: string;
  /** Cuándo: de ahí corre el bloqueo. */
  quitadaEn: Date;
  /** Falso si la auditoría no permite saber si de verdad tenía el permiso. */
  comprobada: boolean;
}

export interface ConsultaDePerdidas {
  empresaId: string;
  permiso: string;
  /** Solo en cajas con turno: el permiso de verlas todas. Con él, también cuenta perder una caja. */
  verTodas: string | null;
}

export interface FotoDeAccesos {
  personas: readonly PersonaHoy[];
  roles: readonly RolHoy[];
  /** Del más nuevo al más viejo. */
  cambios: readonly CambioDeAcceso[];
}

const ACCESOS_A_CAJAS = 'cuentas-por-cobrar.accesos-a-cajas';

interface Situacion {
  puede: Certeza;
  veTodas: Certeza;
}

interface Recorrido {
  estado: EstadoDeAccesos;
  consulta: ConsultaDePerdidas;
  interes: Interes;
  perdidas: Map<string, PerdidaDeAcceso>;
}

function situaciones({ estado, consulta }: Recorrido): Map<string, Situacion> {
  const { permiso, verTodas } = consulta;
  return new Map(
    [...estado.personas].map(([usuarioId, persona]) => [
      usuarioId,
      { puede: podia(estado, persona, permiso), veTodas: verTodas ? tenia(estado, persona, verTodas) : NO },
    ]),
  );
}

/** Se anota solo la primera que aparece de cada persona: la más reciente. */
function anotar({ perdidas }: Recorrido, perdida: PerdidaDeAcceso): void {
  const anterior = perdidas.get(perdida.usuarioId);
  const mismaSinComprobar = anterior?.quitadaEn.getTime() === perdida.quitadaEn.getTime() && !anterior.comprobada;
  if (!anterior || mismaSinComprobar) perdidas.set(perdida.usuarioId, perdida);
}

/**
 * La auditoría dice que se le dio algo que hoy no tiene: se le quitó sin dejar rastro. Se cuenta desde que se le dio,
 * sin comprobar, a quien con ese dato habría podido autorizar.
 */
function anotarLoQueFaltaSinRastro(recorrido: Recorrido, datos: readonly Dato[], quitadaEn: Date): void {
  const faltan = datos.filter((dato) => dato.seDio && dato.leer() === NO);
  if (!faltan.length) return;
  const sinEllos = situaciones(recorrido);
  faltan.forEach((dato) => dato.escribir(DUDA));
  for (const [usuarioId, { puede }] of situaciones(recorrido))
    if (puede > sinEllos.get(usuarioId)!.puede) anotar(recorrido, { usuarioId, quitadaEn, comprobada: false });
}

interface Grupo {
  antes: Map<string, Situacion>;
  despues: Map<string, Situacion>;
  /** A quiénes se les quitó una caja en esa transacción. */
  sinCaja: ReadonlySet<unknown>;
  quitadaEn: Date;
}

/** Si la transacción le quitó algo que le permitía autorizar: dejar de poder, o perder una caja pudiendo. */
function laPerdida(era: Situacion, es: Situacion, sinSuCaja: boolean): { comprobada: boolean } | null {
  const dejoDePoder = era.puede > es.puede;
  const perdioCajas = era.puede > NO && (era.veTodas > es.veTodas || sinSuCaja);
  if (!dejoDePoder && !perdioCajas) return null;
  return { comprobada: era.puede === SI && (!dejoDePoder || es.puede === NO) };
}

function compararGrupo(recorrido: Recorrido, { antes, despues, sinCaja, quitadaEn }: Grupo): void {
  const cuentanLasCajas = recorrido.consulta.verTodas !== null;
  for (const [usuarioId, era] of antes) {
    const perdida = laPerdida(era, despues.get(usuarioId)!, cuentanLasCajas && sinCaja.has(usuarioId));
    if (perdida) anotar(recorrido, { usuarioId, quitadaEn, ...perdida });
  }
}

function deshacerGrupo(recorrido: Recorrido, cambios: readonly CambioDeAcceso[]): void {
  const { estado, interes } = recorrido;
  const quitadaEn = new Date(cambios[0]!.momento);
  const datos = cambios.flatMap((cambio) => datosDe({ estado, cambio, interes }));
  anotarLoQueFaltaSinRastro(recorrido, datos, quitadaEn);
  const despues = situaciones(recorrido);
  datos.forEach(deshacer);
  const cajas = cambios.filter((cambio) => cambio.recurso === ACCESOS_A_CAJAS);
  const sinCaja = new Set(cajas.map((cambio) => cambio.anterior?.usuarioId));
  compararGrupo(recorrido, { antes: situaciones(recorrido), despues, sinCaja, quitadaEn });
}

function porTransaccion(cambios: readonly CambioDeAcceso[]): CambioDeAcceso[][] {
  const grupos = new Map<string, CambioDeAcceso[]>();
  for (const cambio of cambios) grupos.set(cambio.momento, [...(grupos.get(cambio.momento) ?? []), cambio]);
  return [...grupos.values()];
}

const MILISEGUNDOS_POR_DIA = 86_400_000;

/** Hasta cuándo no puede autoaprobarse quien tiene esas pérdidas a su alrededor, o `null` si no hay ninguna. */
export function bloqueoPorPerdidas(perdidas: readonly PerdidaDeAcceso[]): Bloqueo | null {
  if (!perdidas.length) return null;
  const ultima = Math.max(...perdidas.map(({ quitadaEn }) => quitadaEn.getTime()));
  const comprobada = perdidas.some((perdida) => perdida.comprobada && perdida.quitadaEn.getTime() === ultima);
  return { hasta: new Date(ultima + DIAS_DE_BLOQUEO_DE_AUTOAPROBACION * MILISEGUNDOS_POR_DIA), comprobada };
}

/** La pérdida más reciente de cada persona que dejó de poder autorizar en la empresa. */
export function perdidasDeAutorizacion(foto: FotoDeAccesos, consulta: ConsultaDePerdidas): PerdidaDeAcceso[] {
  const { permiso, verTodas, empresaId } = consulta;
  const recorrido: Recorrido = {
    estado: estadoDeHoy(foto.personas, foto.roles),
    consulta,
    interes: { empresaId, permisos: verTodas ? [permiso, verTodas] : [permiso] },
    perdidas: new Map(),
  };
  porTransaccion(foto.cambios).forEach((grupo) => deshacerGrupo(recorrido, grupo));
  return [...recorrido.perdidas.values()];
}
