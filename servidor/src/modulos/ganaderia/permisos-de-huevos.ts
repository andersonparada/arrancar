import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/**
 * El registro del día de los lotes (`planes-2026-12-26/GAN-HC.md` §6). En preparación hasta que la entrega de huevos se
 * publique completa, con su reparto a quien hoy anota muertes.
 */
export const permisosDeHuevos: DefinicionPermiso[] = [
  { clave: 'ganaderia.registros-diarios.ver', descripcion: 'Ver el registro del día y la postura de los lotes' },
  { clave: 'ganaderia.registros-diarios.crear', descripcion: 'Anotar el registro del día de un lote' },
  { clave: 'ganaderia.registros-diarios.anular', descripcion: 'Anular y corregir registros del día' },
].map((permiso) => ({ ...permiso, enPreparacion: true }));
