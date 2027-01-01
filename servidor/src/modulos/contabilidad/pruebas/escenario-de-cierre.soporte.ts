import type { VentasSinFacturaDelCierre } from '../aplicacion/casos-uso/cierre/hallazgos-de-ventas-sin-factura.js';
import type { AvisoDeCierreDeModulo } from '../../core/contratos/contabilidad.contratos.js';
import { UnidadDeTrabajoEnMemoria } from '../../core/compartido/pruebas/dobles-compartidos.js';
import { CerrarPeriodo } from '../aplicacion/casos-uso/cierre/cerrar-periodo.js';
import type { DependenciasDeCierre } from '../aplicacion/casos-uso/cierre/dependencias-de-cierre.js';
import { ListarPeriodos } from '../aplicacion/casos-uso/cierre/listar-periodos.js';
import { ReabrirPeriodo } from '../aplicacion/casos-uso/cierre/reabrir-periodo.js';
import { RevisarCierre } from '../aplicacion/casos-uso/cierre/revisar-cierre.js';
import {
  ConsultasDelCierreFijas,
  DiarioEnMemoria,
  EnlacesFijos,
  ModulosFijos,
  PeriodosDelCierreEnMemoria,
  ReprocesadorFijo,
  SaldosDePeriodoEnMemoria,
} from './dobles-de-cierre.js';
import { MarcoPorOmisionFijo, MarcosEnMemoria } from './dobles-de-estados.js';
import { ModulosActivosFijos } from './dobles-de-enlaces.js';
import { CuentasDeLineasEnMemoria } from './dobles-de-partidas.js';
import { armarEscenarioDePartidas, operador } from './escenario-de-partidas.soporte.js';

export { operador };

/** Los casos de uso del cierre mensual sobre dobles en memoria; la contabilidad inició el 1 de enero de 2026 y «hoy» es el 29 de septiembre. */
export async function armarEscenarioDeCierre() {
  const base = await armarEscenarioDePartidas();
  const periodos = new PeriodosDelCierreEnMemoria();
  const saldos = new SaldosDePeriodoEnMemoria();
  const diario = new DiarioEnMemoria();
  const consultas = new ConsultasDelCierreFijas();
  const modulos = new ModulosFijos();
  const enlaces = new EnlacesFijos();
  const reprocesador = new ReprocesadorFijo();
  const marcos = new MarcosEnMemoria();
  const marcoPorOmision = new MarcoPorOmisionFijo('base_fiscal');
  const modulosActivos = new ModulosActivosFijos(['contabilidad']);
  const avisosDeModulos = {
    delMes: async (): Promise<AvisoDeCierreDeModulo[]> => [],
    delEjercicio: async () => [],
  };
  const politicas = { activas: false, comprasPagadas: async () => politicas.activas };
  const ventasSinFactura: {
    delMes: VentasSinFacturaDelCierre | null;
    leer(): Promise<VentasSinFacturaDelCierre | null>;
  } = {
    delMes: null,
    leer: async () => ventasSinFactura.delMes,
  };
  const variacionEnEspera = { centavos: 0, centavosHasta: async () => variacionEnEspera.centavos };
  const dependencias: DependenciasDeCierre = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria: base.auditoria,
    reloj: base.reloj,
    inicios: base.inicios,
    periodos,
    saldos,
    diario,
    consultas,
    modulos,
    avisosDeModulos,
    politicas,
    ventasSinFactura,
    enlaces,
    cuentas: new CuentasDeLineasEnMemoria(base.cuentas),
    reprocesador,
    marcos,
    configuracionDeMarco: marcoPorOmision,
    modulosActivos,
    variacionEnEspera,
    nombresDeEventos: ['libro-de-compras.documento_registrado'],
  };
  return {
    ...base,
    periodos,
    saldos,
    diario,
    consultas,
    modulos,
    avisosDeModulos,
    ventasSinFactura,
    enlaces,
    reprocesador,
    marcos,
    marcoPorOmision,
    modulosActivos,
    variacionEnEspera,
    revisar: new RevisarCierre(dependencias),
    cerrar: new CerrarPeriodo(dependencias),
    reabrir: new ReabrirPeriodo(dependencias),
    listarPeriodos: new ListarPeriodos(dependencias),
  };
}

export type EscenarioDeCierre = Awaited<ReturnType<typeof armarEscenarioDeCierre>>;

/** Revisa el mes y lo cierra con la huella que vio. */
export async function cerrarConSuHuella(escenario: EscenarioDeCierre, mes: number, motivo?: string) {
  const clave = { ejercicio: 2026, mes };
  const revision = await escenario.revisar.ejecutar(operador, clave);
  return escenario.cerrar.ejecutar(operador, clave, { huella: revision.huella, motivo });
}
