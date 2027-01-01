import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../modulos/core/compartido/dominio/fecha-local.js';
import { BasesDeDemo } from './bases.js';
import { calendarioDeLaDemo, type CalendarioDeLaDemo } from './calendario.js';
import { borrarCarpeta, leerCalendario, prepararCarpeta } from './carpeta.js';
import { NOMBRES_DE_CUENTAS_DE_DEMO } from './cuentas-datos.js';
import {
  aplicarEntorno,
  BarreraDeDemo,
  BASE_DE_COPIA,
  BASE_DE_DEMO,
  BASES_DE_DEMO,
  type EntornoDeDemo,
  RUTA_DE_LA_HOJA,
} from './entorno.js';

export type Avisar = (mensaje: string) => void;

export interface Orden {
  entorno: EntornoDeDemo;
  /** `--dia`: el día en que se enseña. */
  dia?: string | undefined;
  /** `--queseria`: además de las tres empresas, la quesería de ejemplo. */
  queseria?: boolean | undefined;
  /** `--carniceria`: la quesería y, en su misma cuenta, la carnicería. */
  carniceria?: boolean | undefined;
  avisar: Avisar;
}

/** Lo que las órdenes escriben: las dos bases y la carpeta de la demo. */
export interface RecursosDeDemo {
  bases: BasesDeDemo;
  prepararCarpeta: typeof prepararCarpeta;
  borrarCarpeta: typeof borrarCarpeta;
}

const recursosDe = (entorno: EntornoDeDemo): RecursosDeDemo => ({
  bases: new BasesDeDemo(entorno),
  prepararCarpeta,
  borrarCarpeta,
});

/** Las barreras que necesitan conectarse (B4), antes de cualquier escritura. */
async function basesRevisadas({ bases }: RecursosDeDemo): Promise<BasesDeDemo> {
  await bases.exigirSoloDeDemo(NOMBRES_DE_CUENTAS_DE_DEMO, BASES_DE_DEMO);
  return bases;
}

function calendarioDeLaOrden({ dia, queseria, carniceria }: Orden): CalendarioDeLaDemo {
  const hoy = fechaLocalEn(new Date(), ZONA_HORARIA_POR_OMISION);
  const calendario = calendarioDeLaDemo(dia ?? hoy, hoy);
  if (carniceria) return { ...calendario, conQueseria: true, conCarniceria: true };
  return queseria ? { ...calendario, conQueseria: true } : calendario;
}

/** Crea la base, la llena por la API, la comprueba y, solo si pasa, guarda su copia. */
export async function cargar(orden: Orden, recursos = recursosDe(orden.entorno)): Promise<void> {
  const { entorno, avisar } = orden;
  const calendario = calendarioDeLaOrden(orden);
  const bases = await basesRevisadas(recursos);
  const inicio = Date.now();
  if (calendario.aviso) avisar(`AVISO: ${calendario.aviso}`);
  await bases.borrar(BASE_DE_COPIA);
  await bases.recrear(BASE_DE_DEMO);
  recursos.prepararCarpeta(calendario);
  aplicarEntorno(entorno, 'test');
  const { cargarEnLaBase } = await import('./en-la-base.js');
  await cargarEnLaBase(entorno.contrasena, calendario);
  await bases.copiar(BASE_DE_DEMO, BASE_DE_COPIA);
  const segundos = Math.round((Date.now() - inicio) / 1000);
  avisar(`Demo cargada y comprobada en ${segundos} s (día ${calendario.dia}, lunes base ${calendario.lunesBase}).`);
  avisar(`Hoja para la reunión: ${RUTA_DE_LA_HOJA}`);
}

export async function exigirCargada(bases: BasesDeDemo): Promise<void> {
  if (await bases.existe(BASE_DE_DEMO)) return;
  throw new BarreraDeDemo('La demo no está cargada: corra primero npm run demo:cargar -w servidor.');
}

export async function comprobar({ entorno, avisar }: Orden, recursos = recursosDe(entorno)): Promise<void> {
  await exigirCargada(await basesRevisadas(recursos));
  aplicarEntorno(entorno, 'test');
  const { comprobarLaBase } = await import('./en-la-base.js');
  await comprobarLaBase(entorno.contrasena, leerCalendario());
  avisar('La comprobación pasa.');
}

/** Vuelve a dejar la demo como quedó recién cargada. */
export async function reponer({ entorno, avisar }: Orden, recursos = recursosDe(entorno)): Promise<void> {
  const bases = await basesRevisadas(recursos);
  if (!(await bases.existe(BASE_DE_COPIA))) {
    throw new BarreraDeDemo('No hay copia que reponer: corra npm run demo:cargar -w servidor.');
  }
  await bases.copiar(BASE_DE_COPIA, BASE_DE_DEMO);
  avisar('Demo repuesta.');
}

export async function borrar({ entorno, avisar }: Orden, recursos = recursosDe(entorno)): Promise<void> {
  const bases = await basesRevisadas(recursos);
  for (const base of BASES_DE_DEMO) await bases.borrar(base);
  recursos.borrarCarpeta();
  avisar('Demo borrada: sus dos bases y su carpeta.');
}
