import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Cuenta, type DatosDeCuenta } from './cuenta.js';
import { Enlace } from './enlace.js';
import { EnlaceInvalido } from './errores.js';
import { MascaraDeCuentas } from './mascara-de-cuentas.js';
import { tipoDelRubro, type Rubro } from './rubros.js';

const empresa = Identificador.nuevo<'Empresa'>();
const mascara = MascaraDeCuentas.desde('9.9.99.99.999');
const INGRESOS: readonly Rubro[] = ['ingresos_ordinarios', 'otros_ingresos', 'ingresos_financieros'];

function claseDeFlujo(rubro: Rubro): DatosDeCuenta['claseDeFlujo'] {
  if (tipoDelRubro(rubro) === 'resultados') return null;
  return rubro === 'efectivo' ? 'efectivo' : 'operacion';
}

const cuentaDe = (rubro: Rubro) =>
  Cuenta.crear(
    empresa,
    {
      codigo: '1',
      nombre: rubro,
      esDeDetalle: true,
      naturaleza: INGRESOS.includes(rubro) ? 'acreedora' : 'deudora',
      tipo: tipoDelRubro(rubro),
      rubro,
      corriente: false,
      claseDeFlujo: claseDeFlujo(rubro),
      esMonetaria: false,
      pideTercero: false,
      pideCentroDeCosto: false,
      esDeControl: false,
      tratamientoFiscal: 'no_aplica',
      activo: true,
    },
    { mascara, padre: null },
  );

const enlazar = (llave: string, rubro: Rubro) =>
  Enlace.crear(empresa, {
    rol: 'costos_manuales_de_activos',
    llave: { id: llave, nombre: llave },
    cuenta: cuentaDe(rubro),
  });

/** La tabla de «Costos manuales»: qué rubro se acepta y cuál se rechaza en cada procedencia. */
const PROCEDENCIAS: Array<[string, Rubro[], Rubro[]]> = [
  ['importacion', ['impuestos_por_pagar', 'proveedores'], ['efectivo', 'otros_ingresos', 'gastos_de_administracion']],
  ['planilla_de_obra', ['gastos_de_administracion', 'otros_activos'], ['otros_ingresos', 'efectivo']],
  [
    'compra_sin_factura',
    ['otras_cuentas_por_pagar', 'anticipos_a_proveedores'],
    ['impuestos_por_pagar', 'otros_ingresos', 'efectivo'],
  ],
  ['aporte', ['capital', 'cuentas_por_pagar_partes_relacionadas'], ['otros_ingresos', 'proveedores']],
  ['donacion_recibida', ['otros_ingresos', 'ingresos_diferidos'], ['gastos_de_administracion', 'capital']],
  ['desmantelamiento', ['provisiones'], ['proveedores', 'otros_ingresos']],
  ['otra', ['efectivo', 'otros_ingresos', 'gastos_de_administracion', 'capital'], []],
];

describe('las cuentas de cada procedencia de un costo manual de activo', () => {
  describe.each(PROCEDENCIAS)('%s', (llave, admitidos, rechazados) => {
    it('acepta sus rubros', () => {
      for (const rubro of admitidos) expect(() => enlazar(llave, rubro), rubro).not.toThrow();
    });

    it('rechaza los demás', () => {
      for (const rubro of rechazados) expect(() => enlazar(llave, rubro), rubro).toThrow(EnlaceInvalido);
    });
  });
});
