import { conversionDePrueba } from '../../../pruebas/dobles-de-moneda.js';
import { terceroDePrueba } from '../../../pruebas/dobles-de-terceros.js';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import {
  MovimientosEnMemoria,
  PoliticaDeMismaFechaFija,
  PoliticaDeSobregiroFija,
} from '../../../pruebas/dobles-de-movimientos.js';
import type { TiposDeCambioDeBancos } from '../../puertos/puertos-de-moneda.js';
import type { SolicitudDeMovimiento } from '../../dto/movimiento.dto.js';
import {
  CONCEPTO_GENERAL,
  conceptosDeMovimientosDe,
  conceptosSembrados,
} from '../../../pruebas/conceptos-de-prueba.js';
import { CuentasPorPagarFijo } from '../../../pruebas/dobles-de-cheques.js';
import { piezasDeOrigenEnMemoria } from '../../../pruebas/dobles-de-origen.js';
import { puertaDeAprobacionDePrueba } from '../../../pruebas/dobles-de-aprobaciones.js';
import type { ReglasDeAprobacion } from '../../../dominio/aprobaciones/evaluador-de-aprobacion.js';
import { eventosDePrueba } from '../../../pruebas/dobles-de-eventos.js';
import { ReglasDeLaCuenta } from '../../reglas-de-la-cuenta.js';
import { ActualizarMovimiento } from './actualizar-movimiento.js';
import { AnularMovimiento } from './anular-movimiento.js';
import { AsignarTercero } from './asignar-tercero.js';
import { CrearMovimiento } from './crear-movimiento.js';
import { DesmarcarNota } from './desmarcar-nota.js';
import { EliminarMovimiento } from './eliminar-movimiento.js';
import { ListarMovimientos } from './listar-movimientos.js';
import { LigarPagoSustitutoDeApertura } from '../ordenes/ligar-pago-sustituto-de-apertura.js';
import { MarcarNota } from './marcar-nota.js';
import { ObtenerMovimiento } from './obtener-movimiento.js';
import { ReclasificarVarios } from './reclasificar-varios.js';
import { ReclasificarMovimientos } from './reclasificar-movimientos.js';
import { ReporteDeMovimientos } from './reporte-de-movimientos.js';
import { CARGA_SIN_FECHA_DE_INICIO, cargaConFechaDeInicio } from '../../../pruebas/dobles-de-carga-inicial.js';

export const operador = operadorDePrueba();
export const CUENTA = '00000000-0000-4000-8000-000000000001';

/** Una nota de crédito de 100.00 a mitad de enero, con lo que se quiera cambiar. */
export const nota = (cambios: Partial<SolicitudDeMovimiento> = {}): SolicitudDeMovimiento => ({
  cuentaBancariaId: CUENTA,
  tipo: 'credito',
  fecha: '2026-01-15',
  monto: '100.00',
  saldoInicial: false,
  referencia: 'Boleta 123',
  beneficiario: null,
  observaciones: null,
  conceptoId: CONCEPTO_GENERAL,
  ...cambios,
});

interface Opciones {
  permiteSobregiro?: boolean;
  mismaFecha?: boolean;
  /** Cuentas por pagar activo: reserva «Pago a proveedores» a ese módulo (P3). */
  cuentasPorPagar?: boolean;
  /** Las variables `bancos.aprobaciones.*` de la prueba; por omisión ningún tipo pide aprobación. */
  reglasDeAprobacion?: Partial<ReglasDeAprobacion>;
  /** Los tipos de cambio de la prueba; por omisión USD a 7.5 y EUR a 8.5. */
  tiposDeCambio?: TiposDeCambioDeBancos;
}

function reglasDePrueba(registros: MovimientosEnMemoria, permiteSobregiro: boolean) {
  const politicaDeSobregiro = new PoliticaDeSobregiroFija(permiteSobregiro);
  return new ReglasDeLaCuenta({ consultas: registros, politicaDeSobregiro, cargaInicial: CARGA_SIN_FECHA_DE_INICIO });
}

function dependenciasDe(registros: MovimientosEnMemoria, auditoria: AuditoriaEnMemoria, opciones: Opciones) {
  const conceptos = conceptosDeMovimientosDe(conceptosSembrados());
  const { puerta, ...aprobaciones } = puertaDeAprobacionDePrueba(opciones.reglasDeAprobacion);
  const reloj = new RelojFijo();
  return {
    ...eventosDePrueba(conceptos, reloj),
    aprobaciones: puerta,
    manejadorDeAprobaciones: aprobaciones,
    ...piezasDeOrigenEnMemoria(conceptos, new CuentasPorPagarFijo(opciones.cuentasPorPagar ?? false)),
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    conversion: conversionDePrueba(registros, opciones.tiposDeCambio),
    terceros: terceroDePrueba(),
    auditoria,
    correlativos: new CorrelativosEnMemoria(),
    reloj,
    conceptos,
    reglas: reglasDePrueba(registros, opciones.permiteSobregiro ?? false),
    politicaDeMismaFecha: new PoliticaDeMismaFechaFija(opciones.mismaFecha),
  };
}

type Dependencias = ReturnType<typeof dependenciasDe>;

function casosDe(dependencias: Dependencias) {
  return {
    marcar: new MarcarNota(dependencias),
    desmarcar: new DesmarcarNota(dependencias),
    ligarSustituto: new LigarPagoSustitutoDeApertura({
      ...dependencias,
      cargaInicial: cargaConFechaDeInicio('2026-01-01'),
    }),
    listar: new ListarMovimientos(dependencias),
    obtener: new ObtenerMovimiento(dependencias),
    crear: new CrearMovimiento(dependencias),
    actualizar: new ActualizarMovimiento(dependencias),
    anular: new AnularMovimiento(dependencias),
    eliminar: new EliminarMovimiento(dependencias),
    reclasificar: new ReclasificarMovimientos(dependencias),
    reclasificarCheques: new ReclasificarMovimientos(dependencias, 'cheques'),
    reclasificarVarios: new ReclasificarVarios(dependencias),
    asignarTercero: new AsignarTercero(dependencias),
    reporte: new ReporteDeMovimientos(dependencias),
  };
}

/** Los casos de uso de movimientos armados con dobles en memoria, y los dobles para preparar y revisar. */
export function armarEntorno(opciones: Opciones = {}) {
  const registros = new MovimientosEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const dependencias = dependenciasDe(registros, auditoria, opciones);
  return {
    registros,
    auditoria,
    publicador: dependencias.publicador,
    aprobaciones: dependencias.manejadorDeAprobaciones,
    avisos: dependencias.avisos,
    desgloses: dependencias.desgloses,
    cuotas: dependencias.cuotasGuardadas,
    ...casosDe(dependencias),
  };
}
