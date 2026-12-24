import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../modulos/core/compartido/dominio/fecha-local.js';
import { BasesDeDemo } from './bases.js';
import { calendarioDeLaDemo } from './calendario.js';
import { borrarCarpeta, prepararCarpeta } from './carpeta.js';
import { NOMBRES_DE_CUENTAS_DE_DEMO } from './cuentas-datos.js';
import {
  aplicarEntorno,
  BarreraDeDemo,
  BASE_DE_COPIA,
  BASE_DE_DEMO,
  BASES_DE_DEMO,
  type EntornoDeDemo,
} from './entorno.js';

export type Avisar = (mensaje: string) => void;

export interface Orden {
  entorno: EntornoDeDemo;
  /** `--dia`: el día en que se enseña. */
  dia?: string | undefined;
  avisar: Avisar;
}

/** Las barreras que necesitan conectarse (B4), antes de cualquier escritura. */
async function basesRevisadas(entorno: EntornoDeDemo): Promise<BasesDeDemo> {
  const bases = new BasesDeDemo(entorno);
  await bases.exigirSoloDeDemo(NOMBRES_DE_CUENTAS_DE_DEMO, BASES_DE_DEMO);
  return bases;
}

/** Crea la base, la llena por la API, la comprueba y, solo si pasa, guarda su copia. */
export async function cargar({ entorno, dia, avisar }: Orden): Promise<void> {
  const hoy = fechaLocalEn(new Date(), ZONA_HORARIA_POR_OMISION);
  const calendario = calendarioDeLaDemo(dia ?? hoy, hoy);
  const bases = await basesRevisadas(entorno);
  if (calendario.aviso) avisar(`AVISO: ${calendario.aviso}`);
  await bases.borrar(BASE_DE_COPIA);
  await bases.recrear(BASE_DE_DEMO);
  prepararCarpeta(calendario);
  aplicarEntorno(entorno, 'test');
  const { cargarEnLaBase } = await import('./en-la-base.js');
  await cargarEnLaBase(entorno.contrasena);
  await bases.copiar(BASE_DE_DEMO, BASE_DE_COPIA);
  avisar(`Demo cargada y comprobada (día ${calendario.dia}, lunes base ${calendario.lunesBase}).`);
}

export async function exigirCargada(bases: BasesDeDemo): Promise<void> {
  if (await bases.existe(BASE_DE_DEMO)) return;
  throw new BarreraDeDemo('La demo no está cargada: corra primero npm run demo:cargar -w servidor.');
}

export async function comprobar({ entorno, avisar }: Orden): Promise<void> {
  await exigirCargada(await basesRevisadas(entorno));
  aplicarEntorno(entorno, 'test');
  const { comprobarLaBase } = await import('./en-la-base.js');
  await comprobarLaBase(entorno.contrasena);
  avisar('La comprobación pasa.');
}

/** Vuelve a dejar la demo como quedó recién cargada. */
export async function reponer({ entorno, avisar }: Orden): Promise<void> {
  const bases = await basesRevisadas(entorno);
  if (!(await bases.existe(BASE_DE_COPIA))) {
    throw new BarreraDeDemo('No hay copia que reponer: corra npm run demo:cargar -w servidor.');
  }
  await bases.copiar(BASE_DE_COPIA, BASE_DE_DEMO);
  avisar('Demo repuesta.');
}

export async function borrar({ entorno, avisar }: Orden): Promise<void> {
  const bases = await basesRevisadas(entorno);
  for (const base of BASES_DE_DEMO) await bases.borrar(base);
  borrarCarpeta();
  avisar('Demo borrada: sus dos bases y su carpeta.');
}
