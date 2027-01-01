import { registroDeSecretos } from '../core/secretos/contexto.js';
import { dependenciasCompartidas } from '../core/compartido/infraestructura/dependencias-compartidas.js';
import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { casosDeAceptacion, responderPendientesDeLaSat } from './composicion/aceptacion.js';
import { casosDeBandeja } from './composicion/bandeja.js';
import { almacenDeCredenciales, controladorDeConexiones } from './composicion/conexiones.js';
import { controladorDelEmisor } from './composicion/emisor.js';
import { atenderOrdenes } from './composicion/ordenes.js';
import { responderImpedimentosDelNit } from './composicion/impedimentos-del-nit.js';
import { CONFIGURACION_DE_FACTURACION_FEL } from './configuracion.js';
import { avisoDeNotasSinDecidir, impedimentoDeSolicitudes } from './infraestructura/impedimentos-al-desactivar.js';
import { BandejaControlador } from './http/bandeja.controlador.js';
import { rutasDeAceptacion } from './http/aceptacion.rutas.js';
import { rutasDeLaBandeja } from './http/bandeja.rutas.js';
import { rutasDeConexiones } from './http/conexiones.rutas.js';
import { rutasDelEmisor } from './http/emisor.rutas.js';
import { PERMISOS_DE_FACTURACION_FEL, PERMISOS_DE_SOPORTE_DE_FACTURACION_FEL } from './permisos.js';
// generador: importaciones

const compartidas = dependenciasCompartidas();
registroDeSecretos.registrar(almacenDeCredenciales(compartidas));
responderImpedimentosDelNit(compartidas.unidadDeTrabajo);
atenderOrdenes(compartidas);
responderPendientesDeLaSat(compartidas);

/** Certifica facturas con el certificador de la empresa. Ver `docs/modulos/facturacion-fel.md`. */
export const moduloFacturacionFel: DefinicionModulo = {
  clave: 'facturacion-fel',
  nombre: 'Facturación electrónica',
  descripcion: 'Certifica facturas con su certificador: conexión, datos del emisor y resoluciones.',
  dependeDe: [],
  // Lee, sin escribir, si la empresa ya tiene movimientos con efecto real antes de marcarla como de práctica.
  usaTablasDe: ['libro-de-compras', 'libro-de-ventas', 'contabilidad'],
  permisos: [
    ...PERMISOS_DE_FACTURACION_FEL,
    // generador: permisos
  ],
  permisosDeSoporte: PERMISOS_DE_SOPORTE_DE_FACTURACION_FEL,
  configuracion: CONFIGURACION_DE_FACTURACION_FEL,
  impedimentosAlDesactivar: {
    'facturacion-fel': impedimentoDeSolicitudes,
    'cuentas-por-cobrar': impedimentoDeSolicitudes,
    'libro-de-ventas': impedimentoDeSolicitudes,
  },
  avisosAlDesactivar: {
    'facturacion-fel': avisoDeNotasSinDecidir,
    'cuentas-por-cobrar': avisoDeNotasSinDecidir,
    'libro-de-ventas': avisoDeNotasSinDecidir,
  },
  avisoAlDesactivar:
    'Con Factura electrónica apagada, las facturas ya certificadas no se pueden anular ni llevar notas desde aquí. Su XML se sigue pudiendo descargar.',
  rutas: rutasDelModulo([
    rutasDelEmisor(controladorDelEmisor(compartidas)),
    rutasDeConexiones(controladorDeConexiones(compartidas)),
    rutasDeLaBandeja(new BandejaControlador(casosDeBandeja(compartidas))),
    rutasDeAceptacion(casosDeAceptacion(compartidas)),
    // generador: rutas
  ]),
};
