import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

/**
 * Ganadería (`diseno-ganaderia.md` §5.20): clasifica **todas** sus tablas, para proteger la trazabilidad del hato
 * (bajas, compras, traslados, cambios de arete) frente a una inyección SQL o un error de programación. Crece en cada
 * paso con las tablas que agrega; las que no restringe van con `null`, clasificadas a propósito.
 *
 * GAN-1: solo catálogos, que la aplicación crea, edita y elimina con normalidad.
 */
export const RESTRICCIONES_DE_GANADERIA: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'ganaderia.establecimientos': null,
  'ganaderia.fierros': null,
  'ganaderia.razas': null,
  'ganaderia.productos_sanitarios': null,
};
