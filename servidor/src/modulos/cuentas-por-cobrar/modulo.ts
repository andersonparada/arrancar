import { conEtiquetas } from '../core/modulos-sistema/etiquetas-de-configuracion.js';
import { ETIQUETAS_DE_CUENTAS_POR_COBRAR } from './etiquetas-de-configuracion.js';
import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { rutasDeAplicacionesComponidas } from './composicion/aplicaciones.js';
import { rutasDeCastigosComponidas } from './composicion/castigos.js';
import { rutasDeCobrosComponidas } from './composicion/cobros.js';
import { rutasDeDepositosDeEfectivoComponidas } from './composicion/depositos-de-efectivo.js';
import { rutasDeSalidasDeValoresComponidas } from './composicion/salidas-de-valores.js';
import { rutasDeConteosDeValoresComponidas } from './composicion/conteos-de-valores.js';
import { rutasDePagosEnCajaComponidas } from './composicion/pagos-en-caja.js';
import { rutasDeCondicionesComponidas } from './composicion/condiciones.js';
import { rutasDeDocumentosComponidas } from './composicion/documentos.js';
import { configuracionDeCuentasPorCobrar } from './configuracion.js';
import { rutasDeFuncionesComponidas, valoresDeSesionDeFunciones } from './composicion/funciones.js';
import { rutasDeInteresesComponidas, valoresDeSesionDeIntereses } from './composicion/intereses.js';
import { rutasSinCarteraComponidas } from './composicion/sin-cartera.js';
import { rutasDeSaldosComponidas } from './composicion/saldos.js';
import { rutasDeSaldosInicialesComponidas } from './composicion/saldos-iniciales.js';
import { rutasDeDevolucionesComponidas } from './composicion/devoluciones.js';
import { rutasDeAutorizaciones } from './composicion/autorizaciones.js';
import { rutasDeAccesosACajas } from './composicion/accesos-a-cajas.js';
import { rutasDeCajas } from './composicion/cajas.js';
import { rutasDeTurnos } from './composicion/turnos.js';
import { rutasDeVentas } from './composicion/ventas.js';
import { rutasDeDevolucionesDeVentaComponidas } from './composicion/devoluciones-de-venta.js';
import { atenderOrdenesDeGanaderia } from './composicion/ganaderia.js';
import { responderActividadDePractica } from './composicion/practica-de-fel.js';
import { rutasDeArqueos } from './composicion/arqueos.js';
import { rutasDeMovimientos } from './composicion/movimientos.js';
import {
  impedimentoDeBancos,
  impedimentoDeFacturaElectronica,
  impedimentoDeInventarios,
  impedimentoDeProduccion,
  impedimentoDeVentas,
  impedimentoDeVentasSinFactura,
} from './infraestructura/impedimentos-al-desactivar.js';
import { ALCANCE_DE_CAJAS } from './infraestructura/persistencia/alcance-de-cajas.js';
import { PERMISOS_DE_CUENTAS_POR_COBRAR } from './permisos.js';
import { rutasDeReportesDeCarteraComponidas } from './composicion/reportes-de-cartera.js';
import { rutasDeCatalogosDeVenta } from './composicion/catalogos-de-venta.js';
import { rutasDeReportesDeVentasComponidas } from './composicion/reportes-de-ventas.js';
import { rutasDelMostrador } from './composicion/mostrador.js';
import { rutasDeNotasDeVentaComponidas } from './composicion/notas-de-venta.js';
import { rutasDeNotasRechazadasComponidas } from './composicion/notas-rechazadas.js';
import { rutasDeRechazosFelComponidas } from './composicion/rechazos-fel.js';
import { responderDocumentosDeLaBandeja, rutasDeFacturaElectronica } from './composicion/factura-electronica.js';
import { rutasDeLotesVencidos } from './composicion/lotes-vencidos.js';
import { responderElCierreDeInventarios, rutasDeLoPorDescargar } from './composicion/por-descargar.js';
import { permisosDeSoporte } from './permisos-de-soporte.js';
import { RECURSOS_SENSIBLES_DE_VENTAS } from './recursos-sensibles.js';
import { respuestaDeRolesEnUsoComponida } from './composicion/roles-en-uso.js';
import { respuestaDeSaldosDeVentasComponida } from './composicion/saldos-de-auxiliares.js';
import { respuestaDeVentasDeArticulos } from './composicion/ventas-de-articulos.js';
import { respuestaDeDineroDeVentasYCobros } from './composicion/dinero.js';
// generador: importaciones

responderActividadDePractica();
responderDocumentosDeLaBandeja();

/**
 * Ventas y cobros: ventas de mostrador y de control, caja con turnos, crédito y cartera de clientes. Un solo módulo
 * con funciones que cada empresa enciende (caja, crédito, cartera, control de existencias). Inventarios, Libro de
 * ventas, Libro de compras y Bancos son opcionales: sus tablas se leen y se les apunta, pero pueden estar apagados.
 * Ver `docs/modulos/diseno-ventas-y-caja.md` (§24).
 */
export const moduloCuentasPorCobrar: DefinicionModulo = {
  clave: 'cuentas-por-cobrar',
  nombre: 'Ventas y cobros',
  descripcion: 'Ventas de mostrador y de control, caja, crédito y cartera de clientes',
  dependeDe: ['terceros'],
  usaTablasDe: [
    'inventarios',
    'libro-de-ventas',
    'libro-de-compras',
    'bancos',
    'planilla',
    'cuentas-por-pagar',
    'facturacion-fel',
    'produccion',
  ],
  impedimentosAlDesactivar: {
    bancos: impedimentoDeBancos,
    'cuentas-por-cobrar': impedimentoDeVentas,
    inventarios: impedimentoDeInventarios,
    produccion: impedimentoDeProduccion,
    'facturacion-fel': impedimentoDeFacturaElectronica,
    'libro-de-ventas': impedimentoDeVentasSinFactura,
  },
  permisosDeSoporte,
  permisos: [
    ...PERMISOS_DE_CUENTAS_POR_COBRAR,
    // generador: permisos
  ],
  recursosConAlcance: [
    {
      clave: 'cuentas-por-cobrar.cajas',
      descripcion: 'Cajas',
      permisoVerTodos: 'cuentas-por-cobrar.cajas.ver-todas',
      permisoAsignar: 'cuentas-por-cobrar.cajas.asignar',
      alcance: ALCANCE_DE_CAJAS,
    },
  ],
  recursosSensibles: RECURSOS_SENSIBLES_DE_VENTAS,
  configuracion: conEtiquetas(configuracionDeCuentasPorCobrar, ETIQUETAS_DE_CUENTAS_POR_COBRAR),
  valoresDeSesion: async (contexto) => ({
    ...(await valoresDeSesionDeFunciones(contexto)),
    ...(await valoresDeSesionDeIntereses()),
  }),
  rutas: rutasDelModulo([
    rutasDeFuncionesComponidas(),
    ...rutasDeCatalogosDeVenta(),
    rutasDeCajas(),
    rutasDeAccesosACajas(),
    rutasDeTurnos(),
    rutasDeArqueos(),
    rutasDeMovimientos(),
    rutasDeAutorizaciones(),
    rutasDeVentas(),
    rutasDeDevolucionesDeVentaComponidas(),
    rutasDelMostrador(),
    rutasDeFacturaElectronica(),
    rutasDeNotasDeVentaComponidas(),
    rutasDeNotasRechazadasComponidas(),
    rutasDeRechazosFelComponidas(),
    rutasDeLoPorDescargar(),
    rutasDeLotesVencidos(),
    responderElCierreDeInventarios(),
    atenderOrdenesDeGanaderia(),
    rutasDeDocumentosComponidas(),
    rutasSinCarteraComponidas(),
    rutasDeCondicionesComponidas(),
    rutasDeAplicacionesComponidas(),
    rutasDeCobrosComponidas(),
    rutasDePagosEnCajaComponidas(),
    rutasDeDepositosDeEfectivoComponidas(),
    rutasDeSalidasDeValoresComponidas(),
    rutasDeConteosDeValoresComponidas(),
    ...rutasDeSaldosComponidas(),
    rutasDeDevolucionesComponidas(),
    rutasDeCastigosComponidas(),
    rutasDeReportesDeCarteraComponidas(),
    rutasDeSaldosInicialesComponidas(),
    rutasDeInteresesComponidas(),
    rutasDeReportesDeVentasComponidas(),
    respuestaDeSaldosDeVentasComponida(),
    respuestaDeVentasDeArticulos(),
    respuestaDeRolesEnUsoComponida(),
    // generador: rutas
    respuestaDeDineroDeVentasYCobros(),
  ]),
};
