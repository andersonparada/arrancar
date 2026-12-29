/** Datos de prueba de «Dinero por mes»: una empresa sin régimen ni módulos, a la que cada prueba le agrega lo suyo. */
import type {
  AporteDeDinero,
  HechoDeDinero,
  PagoPendiente,
} from '../../core/contratos/presupuestos-dinero.contratos.js';
import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import type { DatosDelDinero, ImpuestosDeLaEmpresa } from '../dominio/dinero/entrada.js';
import type { Tasas } from '../dominio/dinero/impuestos.js';
import type { HechoQueConsume, RenglonPrevisto, RubroDelDinero } from '../dominio/dinero/previsto.js';
import type { AccionDeSeguimiento } from '../dominio/dinero/seguimiento.js';

export const q = (monto: string | number) => aCentavos(Number(monto).toFixed(2));

export const TASAS: Tasas = {
  iva: 12,
  pequeno: 5,
  ict: 1.5,
  ictExportacion: 2,
  isrPrimerTramo: 5,
  isrExcedente: 7,
  isrLimiteCentavos: q(30000),
};

export const rubroDeDinero = (id: string, extra: Partial<RubroDelDinero> = {}): RubroDelDinero => ({
  id,
  nombre: id,
  orden: 1,
  mide: 'gasto',
  mueveDinero: true,
  pagaIva: false,
  sentido: null,
  esDePlanilla: false,
  cuentaIds: [],
  conceptoIds: [id],
  ...extra,
});

export const renglonDe = (rubroId: string, mes: string, monto: number): RenglonPrevisto => ({
  id: `${rubroId}:${mes}`,
  rubroId,
  mes: `${mes}-01`,
  mesesParaPagar: 0,
  centavos: q(monto),
});

export const compra = (mes: string, monto: number, conceptoId: string): HechoQueConsume => ({
  mes: `${mes}-01`,
  centavos: q(monto),
  medidas: ['gasto', 'compra'],
  conceptoId,
});

export const venta = (mes: string, base: number, iva = 0): HechoDeDinero => ({
  clase: 'venta',
  mes: `${mes}-01`,
  baseCentavos: q(base),
  ivaCentavos: q(iva),
  totalCentavos: q(base + iva),
  consumeCentavos: q(base),
  exportacionCentavos: 0,
});

export const marca = (renglonId: string, accion: AccionDeSeguimiento, monto: number) => ({
  id: `marca-${renglonId}-${accion}`,
  renglonId,
  accion,
  centavos: q(monto),
  mesOrigen: `${renglonId.split(':')[1]}-01`,
  mesNuevo: null as string | null,
});

export const aporte = (extra: Partial<AporteDeDinero>): AporteDeDinero => ({
  titulo: 'Bancos',
  permisoDeDetalle: 'ver',
  ...extra,
});

export const saldoDe = (monto: number) => aporte({ saldos: [{ nombre: 'Monetaria', centavos: q(monto) }] });

export const pago = (sentido: 'entra' | 'sale', fecha: string, monto: number): PagoPendiente => ({
  sentido,
  concepto: 'Alguien',
  fecha,
  centavos: q(monto),
});

export const impuestosDe = (iva: string, isr: string | null = null, remanente = 0): ImpuestosDeLaEmpresa => ({
  regimen: { iva, isr },
  tasas: TASAS,
  remanenteCentavos: q(remanente),
  primerMesSinDeclarar: null,
});

export const datosDeDinero = (extra: Partial<DatosDelDinero>): DatosDelDinero => ({
  hoy: '2027-05-10',
  meses: 4,
  rubros: [],
  renglones: [],
  seguimientos: [],
  compras: [],
  creditoPorMes: new Map(),
  retencionesPorEnterar: [],
  aportes: [],
  impuestos: null,
  ajustes: [],
  parametros: { restoQueSeIgnora: q(100), calcularImpuestos: true },
  permisos: new Set(['ver']),
  ...extra,
});
