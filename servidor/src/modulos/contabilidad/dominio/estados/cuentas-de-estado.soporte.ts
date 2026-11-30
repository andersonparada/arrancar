import type { CuentaDeEstado } from './estado.js';

/** Una cuenta de detalle de balance con lo mínimo; cada prueba cambia lo que necesita. */
export const cuentaDeEstado = (id: string, cambios: Partial<CuentaDeEstado> = {}): CuentaDeEstado => ({
  id,
  codigo: id,
  nombre: `Cuenta ${id}`,
  naturaleza: 'deudora',
  tipo: 'balance',
  rubro: 'efectivo',
  corriente: true,
  claseDeFlujo: 'efectivo',
  esDeDetalle: true,
  ...cambios,
});

/** Las cuentas de una empresa pequeña: caja, equipo con su depreciación, proveedores, préstamo, capital, ventas y gastos. */
export const cuentasDeEjemplo = (): CuentaDeEstado[] => [
  cuentaDeEstado('caja'),
  cuentaDeEstado('clientes', { rubro: 'cuentas_por_cobrar', claseDeFlujo: 'operacion' }),
  cuentaDeEstado('equipo', {
    rubro: 'propiedad_planta_y_equipo',
    corriente: false,
    claseDeFlujo: 'inversion',
  }),
  cuentaDeEstado('depreciacion', {
    rubro: 'propiedad_planta_y_equipo',
    corriente: false,
    claseDeFlujo: 'operacion',
    naturaleza: 'acreedora',
  }),
  cuentaDeEstado('proveedores', { rubro: 'proveedores', claseDeFlujo: 'operacion', naturaleza: 'acreedora' }),
  cuentaDeEstado('prestamo', {
    rubro: 'prestamos_largo_plazo',
    corriente: false,
    claseDeFlujo: 'financiamiento',
    naturaleza: 'acreedora',
  }),
  cuentaDeEstado('capital', { rubro: 'capital', claseDeFlujo: 'financiamiento', naturaleza: 'acreedora' }),
  cuentaDeEstado('ventas', {
    tipo: 'resultados',
    rubro: 'ingresos_ordinarios',
    claseDeFlujo: null,
    naturaleza: 'acreedora',
  }),
  cuentaDeEstado('gastos', { tipo: 'resultados', rubro: 'gastos_de_administracion', claseDeFlujo: null }),
  cuentaDeEstado('gasto-depreciacion', { tipo: 'resultados', rubro: 'gastos_de_administracion', claseDeFlujo: null }),
  cuentaDeEstado('isr', { tipo: 'resultados', rubro: 'impuesto_sobre_la_renta', claseDeFlujo: null }),
];
