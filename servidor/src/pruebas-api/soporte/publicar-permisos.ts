import { obtenerRegistroModulos } from '../../modulos/core/modulos-sistema/registro-global.js';

/**
 * Publica en el registro de esta corrida lo que un módulo todavía tiene en preparación (no se ofrece a ningún rol hasta
 * que existan sus pantallas), para poder probar sus rutas. Llamar en un `beforeAll`, con la aplicación ya armada.
 */
export function publicarModulo(clave: string): void {
  const modulo = obtenerRegistroModulos().obtener(clave);
  for (const declarado of [...(modulo?.permisos ?? []), ...(modulo?.configuracion ?? [])])
    declarado.enPreparacion = false;
}
