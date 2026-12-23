import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { SuperaccesoNoVende } from '../../errores-de-ventas.js';

/**
 * Soporte consulta y configura, pero no vende ni entrega (VCJ-8, punto 32): quien vende responde por el dinero, el
 * número y la mercadería. No depende de los permisos, así que se rechaza aunque el usuario tenga un rol en la cuenta.
 * @throws SuperaccesoNoVende si el operador es de superacceso.
 */
export function exigirQuienVende({ esSuperacceso }: Operador): void {
  if (esSuperacceso) throw new SuperaccesoNoVende();
}
