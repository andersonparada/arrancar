import { existsSync, lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { CalendarioDeLaDemo } from './calendario.js';
import {
  BarreraDeDemo,
  CARPETA_DE_ARCHIVOS,
  CARPETA_DE_DEMO,
  RUTA_DE_INSTALACION,
  RUTA_DEL_CALENDARIO,
} from './entorno.js';

/** Límite de ventas del pequeño contribuyente por año; el de 2027, por cotejar con el Diario Oficial. */
const LIMITES_DEL_PEQUENO_CONTRIBUYENTE = { '2026': 500285, '2027': 540307.5 };

/** La configuración de instalación propia de la demo (tabla del punto 3 del diseño). */
export function configuracionDeInstalacion({ origenDesde }: CalendarioDeLaDemo): Record<string, unknown> {
  return {
    'cultivos.jornales.origen': 'planilla',
    'cultivos.jornales.origen_desde': origenDesde,
    'libro-de-ventas.pequeno_contribuyente.limites_anuales': LIMITES_DEL_PEQUENO_CONTRIBUYENTE,
  };
}

/** B7. @throws BarreraDeDemo si la carpeta no es la propia de la demo o es un enlace. */
export function exigirCarpetaDeDemo(ruta: string): string {
  const completa = resolve(ruta);
  const esEnlace = existsSync(completa) && lstatSync(completa).isSymbolicLink();
  if (completa !== CARPETA_DE_DEMO || esEnlace) {
    throw new BarreraDeDemo(`Solo se borra ${CARPETA_DE_DEMO}, y no ${completa}.`);
  }
  return completa;
}

export function borrarCarpeta(ruta: string = CARPETA_DE_DEMO): void {
  rmSync(exigirCarpetaDeDemo(ruta), { recursive: true, force: true });
}

/** La carpeta vacía, con la configuración de instalación y el calendario de esta carga. */
export function prepararCarpeta(calendario: CalendarioDeLaDemo): void {
  borrarCarpeta();
  mkdirSync(CARPETA_DE_ARCHIVOS, { recursive: true });
  writeFileSync(RUTA_DE_INSTALACION, `${JSON.stringify(configuracionDeInstalacion(calendario), null, 2)}\n`);
  writeFileSync(RUTA_DEL_CALENDARIO, `${JSON.stringify(calendario)}\n`);
}

/** El calendario con que se cargó: la comprobación compara contra esas fechas. @throws BarreraDeDemo si falta. */
export function leerCalendario(): CalendarioDeLaDemo {
  if (!existsSync(RUTA_DEL_CALENDARIO)) {
    throw new BarreraDeDemo('Falta el calendario de la carga: corra npm run demo:cargar -w servidor.');
  }
  return JSON.parse(readFileSync(RUTA_DEL_CALENDARIO, 'utf8')) as CalendarioDeLaDemo;
}
