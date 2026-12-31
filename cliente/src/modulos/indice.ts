import type { DefinicionModuloCliente } from './core/tipos';
import { moduloCore } from './core/modulo';
import { moduloEmpresas } from './empresas/modulo';
import { moduloTerceros } from './terceros/modulo';
import { moduloBancos } from './bancos/modulo';
import { moduloLibroDeCompras } from './libro-de-compras/modulo';
import { moduloCuentasPorPagar } from './cuentas-por-pagar/modulo';
import { moduloCajaChica } from './caja-chica/modulo';
import { moduloCuentasPorLiquidar } from './cuentas-por-liquidar/modulo';
import { moduloActivosFijos } from './activos-fijos/modulo';
import { moduloInventarios } from './inventarios/modulo';
import { moduloMultimoneda } from './multimoneda/modulo';
import { moduloParcelas } from './parcelas/modulo';
import { moduloLibroDeVentas } from './libro-de-ventas/modulo';
import { moduloContabilidad } from './contabilidad/modulo';
import { moduloCuentasPorCobrar } from './cuentas-por-cobrar/modulo';
import { moduloGanaderia } from './ganaderia/modulo';
import { moduloCultivos } from './cultivos/modulo';
import { moduloPlanilla } from './planilla/modulo';
import { moduloFacturacionFel } from './facturacion-fel/modulo';
import { moduloPresupuestos } from './presupuestos/modulo';
import { moduloProduccion } from './produccion/modulo';
import { moduloCompras } from './compras/modulo';
// generador: importaciones

/** Módulos del frontend, en el orden del menú; el core va al final (Cuenta y Soporte). */
export const modulosCliente: readonly DefinicionModuloCliente[] = [
  moduloEmpresas,
  moduloTerceros,
  moduloBancos,
  moduloLibroDeCompras,
  moduloCuentasPorPagar,
  moduloCajaChica,
  moduloCuentasPorLiquidar,
  moduloActivosFijos,
  moduloInventarios,
  moduloMultimoneda,
  moduloParcelas,
  moduloLibroDeVentas,
  moduloContabilidad,
  moduloCuentasPorCobrar,
  moduloGanaderia,
  moduloCultivos,
  moduloPlanilla,
  moduloFacturacionFel,
  moduloPresupuestos,
  moduloProduccion,
  moduloCompras,
  // generador: modulos
  moduloCore,
];
