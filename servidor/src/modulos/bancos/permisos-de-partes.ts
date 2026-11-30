import { permisosDeAprobaciones } from './aprobaciones.modulo.js';
import { permisosDeImpresionDeCheques } from './impresion-de-cheques.modulo.js';
import { permisosDeTarjetas } from './tarjetas.modulo.js';

/** Los permisos de las partes de Bancos que se declaran en su propio archivo (para que `modulo.ts` no pase de 200 líneas). */
export const permisosDeLasPartes = [...permisosDeImpresionDeCheques, ...permisosDeAprobaciones, ...permisosDeTarjetas];
