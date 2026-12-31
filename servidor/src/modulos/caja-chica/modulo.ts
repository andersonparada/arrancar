import { conEtiquetas } from '../core/modulos-sistema/etiquetas-de-configuracion.js';
import { ETIQUETAS_DE_CAJA_CHICA } from './etiquetas-de-configuracion.js';
import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { ALCANCE_DE_FONDOS } from './infraestructura/persistencia/accesos-a-fondos.tablas.js';
import { configuracionDeCajaChica } from './configuracion.js';
import { PERMISOS_DE_CAJA_CHICA } from './permisos.js';
import { rutasDeArqueosComponidas } from './composicion/arqueos.js';
import { rutasDeAccesosAFondosComponidas } from './composicion/accesos-a-fondos.js';
import { rutasDeDocumentoAnuladoComponidas } from './composicion/documento-anulado.js';
import { rutasDeCatalogosComponidas } from './composicion/catalogos.js';
import { respuestasAContabilidadComponidas } from './composicion/contabilidad.js';
import { rutasDeComprobantesComponidas } from './composicion/comprobantes.js';
import { rutasDeFondosComponidas } from './composicion/fondos.js';
import { rutasDeReportesDeCajaChicaComponidas } from './composicion/reportes.js';
import { rutasDeReposicionesComponidas } from './composicion/reposiciones.js';
import { rutasDeValesProvisionalesComponidas } from './composicion/vales-provisionales.js';
import { permisosDeSoporte } from './permisos-de-soporte.js';
import { respuestaDeDineroDeCajaChica } from './composicion/dinero.js';
// generador: importaciones

/**
 * Fondos fijos de efectivo a cargo de un custodio para gastos menores, con reposición, arqueo y cierre. Ver
 * `docs/modulos/caja-chica.md`.
 */
export const moduloCajaChica: DefinicionModulo = {
  clave: 'caja-chica',
  nombre: 'Caja chica',
  descripcion: 'Fondos fijos de efectivo a cargo de un custodio para gastos menores, con reposición, arqueo y cierre',
  dependeDe: ['libro-de-compras', 'bancos'],
  permisosDeSoporte,
  permisos: PERMISOS_DE_CAJA_CHICA,
  configuracion: conEtiquetas(configuracionDeCajaChica, ETIQUETAS_DE_CAJA_CHICA),
  recursosConAlcance: [
    {
      clave: 'caja-chica.fondos',
      descripcion: 'Fondos de caja chica',
      permisoVerTodos: 'caja-chica.fondos.ver-todos',
      permisoAsignar: 'caja-chica.fondos.asignar',
      alcance: ALCANCE_DE_FONDOS,
    },
  ],
  rutas: rutasDelModulo([
    rutasDeFondosComponidas(),
    rutasDeAccesosAFondosComponidas(),
    rutasDeComprobantesComponidas(),
    rutasDeDocumentoAnuladoComponidas(),
    rutasDeReposicionesComponidas(),
    rutasDeArqueosComponidas(),
    rutasDeValesProvisionalesComponidas(),
    rutasDeCatalogosComponidas(),
    rutasDeReportesDeCajaChicaComponidas(),
    respuestasAContabilidadComponidas(),
    // generador: rutas
    respuestaDeDineroDeCajaChica(),
  ]),
};
