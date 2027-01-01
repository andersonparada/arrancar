import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { configuracionDeCompras } from './configuracion.js';
import { rutasDeFacturas } from './composicion/facturas.js';
import { rutasDeLasPantallas } from './composicion/pantallas.js';
import { rutasDeComprasYPresupuesto } from './composicion/presupuesto.js';
import { rutasDeOrdenes } from './composicion/ordenes.js';
import { rutasDeRecepciones } from './composicion/recepciones.js';
import { rutasDeReportesDeCompras } from './composicion/reportes.js';
import { impedimentoDeOrdenes, impedimentoDeOrdenesParaBodega } from './infraestructura/impedimentos-al-desactivar.js';
import { permisosDeSoporte } from './permisos-de-soporte.js';
import { PERMISOS_DE_COMPRAS, VER_PRECIOS } from './permisos.js';
// generador: importaciones

/** Lo que se pide a los proveedores. Ver `docs/modulos/compras.md`. */
export const moduloCompras: DefinicionModulo = {
  clave: 'compras',
  nombre: 'Órdenes de compra',
  descripcion: 'Lo que se pide a los proveedores',
  dependeDe: ['terceros', 'libro-de-compras'],
  usaTablasDe: ['inventarios'],
  impedimentosAlDesactivar: { compras: impedimentoDeOrdenes, inventarios: impedimentoDeOrdenesParaBodega },
  recursosSensibles: [
    { recurso: 'compras.ordenes', permisoParaVer: VER_PRECIOS },
    { recurso: 'compras.recepciones', permisoParaVer: VER_PRECIOS },
    { recurso: 'compras.facturas', permisoParaVer: VER_PRECIOS },
    { recurso: 'compras.excepciones', permisoParaVer: VER_PRECIOS },
  ],
  permisosDeSoporte,
  configuracion: configuracionDeCompras,
  permisos: [
    ...PERMISOS_DE_COMPRAS,
    // generador: permisos
  ],
  rutas: rutasDelModulo([
    rutasDeOrdenes(),
    rutasDeLasPantallas(),
    rutasDeRecepciones(),
    rutasDeFacturas(),
    rutasDeReportesDeCompras(),
    rutasDeComprasYPresupuesto(),
    // generador: rutas
  ]),
};
