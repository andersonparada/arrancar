import { ReprocesarClasificaciones } from '../aplicacion/casos-uso/hechos/reprocesar-clasificaciones.js';
import { CorrelativosEnMemoria, UnidadDeTrabajoEnMemoria } from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { SaldosDeAuxiliares } from '../../core/contratos/contabilidad.contratos.js';
import { ArmarAperturasAlCerrarLaCarga } from '../aplicacion/casos-uso/apertura/armar-al-cerrar-la-carga.js';
import { ArmarAperturas } from '../aplicacion/casos-uso/apertura/armar-aperturas.js';
import { CancelarAperturasAlReabrirLaCarga } from '../aplicacion/casos-uso/apertura/cancelar-al-reabrir-la-carga.js';
import { CancelarAperturas } from '../aplicacion/casos-uso/apertura/cancelar-aperturas.js';
import type { DependenciasDeApertura } from '../aplicacion/casos-uso/apertura/dependencias-de-apertura.js';
import { RevisarCierreDeCarga } from '../aplicacion/casos-uso/apertura/revisar-cierre-de-carga.js';
import { VistaPreviaDeAperturas } from '../aplicacion/casos-uso/apertura/vista-previa-de-aperturas.js';
import { AperturasEnMemoria, ModulosApagadosFijos, SaldosDeModulosFijos } from './dobles-de-apertura.js';
import { CuentasDeLineasEnMemoria } from './dobles-de-partidas.js';
import { armarEscenarioDeHechos, operador } from './escenario-de-hechos.soporte.js';

export { operador };

/** Los saldos que respondería Bancos: Q1,500.00 en una cuenta bancaria. */
export const saldosDeBancos = (cambios: Partial<SaldosDeAuxiliares> = {}): SaldosDeAuxiliares => ({
  nombreDelModulo: 'Bancos',
  lineas: [
    { rol: 'cuenta_bancaria', llave: 'banco-1', terceroId: null, montoCentavos: 150_000, etiqueta: 'Monetaria' },
  ],
  pendientes: [],
  ...cambios,
});

/** Lo que respondería Cuentas por pagar: Q800.00 a un proveedor y Q20.00 de retenciones de antes del inicio. */
export const saldosDeCuentasPorPagar = (): SaldosDeAuxiliares => ({
  nombreDelModulo: 'Cuentas por pagar',
  lineas: [
    { rol: 'proveedores', llave: null, terceroId: 'tercero-1', montoCentavos: -80_000, etiqueta: 'Veterinaria El Sol' },
    { rol: 'retenciones_de_apertura', llave: null, terceroId: null, montoCentavos: -2_000, etiqueta: 'Retenciones' },
  ],
  pendientes: [],
});

/**
 * Los casos de uso de la apertura sobre dobles en memoria: el escenario de los hechos (Bancos, Proveedores, enlaces) más la
 * puente, las retenciones de apertura y un capital. Los módulos todavía no responden nada: la prueba pone `saldos.respuestas`.
 */
export async function armarEscenarioDeApertura() {
  const base = await armarEscenarioDeHechos();
  const saldos = new SaldosDeModulosFijos();
  const modulosApagados = new ModulosApagadosFijos();
  const puente = await base.crearDetalle({ codigo: '1.4', nombre: 'Puente de apertura' });
  const retenciones = await base.crearDetalle({ codigo: '1.6', nombre: 'Retenciones de apertura' });
  const capital = await base.crearDetalle({ codigo: '1.9', nombre: 'Capital' });
  base.enlaces.enlazar('cuenta_bancaria', base.banco.id);
  base.enlaces.enlazar('puente_de_apertura', puente.id);
  base.enlaces.enlazar('retenciones_de_apertura', retenciones.id);
  const apertura = new AperturasEnMemoria(base.partidas, base.cuentas, base.hechos);
  const dependencias: DependenciasDeApertura = {
    resueltas: { listar: async () => [] },
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria: base.auditoria,
    correlativos: new CorrelativosEnMemoria(true),
    partidas: base.partidas,
    consultas: base.partidas,
    periodos: base.periodos,
    periodosDelCierre: base.periodos,
    cuentas: new CuentasDeLineasEnMemoria(base.cuentas),
    inicios: base.inicios,
    hechos: base.hechos,
    enlaces: base.enlaces,
    saldos,
    apertura,
    modulosApagados,
    pendientes: base.pendientes,
    clasificaciones: new ReprocesarClasificaciones(base.dependencias),
  };
  const armar = new ArmarAperturas(dependencias);
  const cancelar = new CancelarAperturas(dependencias);
  return {
    ...base,
    saldos,
    apertura,
    modulosApagados,
    cuentasDeApertura: { puente, retenciones, capital },
    armar,
    cancelar,
    revisar: new RevisarCierreDeCarga(dependencias),
    vistaPrevia: new VistaPreviaDeAperturas(dependencias),
    alCerrar: new ArmarAperturasAlCerrarLaCarga(dependencias, armar),
    alReabrir: new CancelarAperturasAlReabrirLaCarga(dependencias, cancelar),
    /** El inicio de la empresa (siempre existe en el escenario). */
    inicio: async () => (await base.inicios.obtener())!,
    /** Las partidas de apertura de los módulos que hay en memoria. */
    aperturasDeModulos: () =>
      base.partidas.todas().filter((partida) => {
        const { tipo, origenModulo } = partida.instantanea();
        return tipo === 'apertura' && origenModulo !== null;
      }),
  };
}
