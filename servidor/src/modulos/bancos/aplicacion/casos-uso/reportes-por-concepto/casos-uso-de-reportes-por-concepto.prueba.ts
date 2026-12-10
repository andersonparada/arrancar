import { describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { TipoDeCambioNoDisponible } from '../../../../core/monedas/dominio/errores.js';
import { TiposDeCambioFijos } from '../../../pruebas/dobles-de-moneda.js';
import { ConsultasDeTotalesFijas, totalesDe } from '../../../pruebas/dobles-de-totales-por-concepto.js';
import type { SaldoDeUnaMoneda, TotalesDeUnConcepto } from '../../dto/reportes-por-concepto.dto.js';
import { ReporteDeFlujoDeEfectivo } from './reporte-de-flujo-de-efectivo.js';
import { ReporteDeMovimientosPorConcepto } from './reporte-de-movimientos-por-concepto.js';

const operador = operadorDePrueba();
const rango = { desde: '2026-02-01', hasta: '2026-02-28' };

interface OpcionesDelEscenario {
  cuentas?: string[];
  extranjeros?: SaldoDeUnaMoneda[];
  tiposDeCambio?: TiposDeCambioFijos;
}

function armar(
  totales: TotalesDeUnConcepto[],
  { cuentas = ['cb-1'], extranjeros = [], tiposDeCambio = new TiposDeCambioFijos() }: OpcionesDelEscenario = {},
) {
  const saldos = { saldoAlInicio: '100.00', saldoAlFinal: '150.00' };
  const consultas = new ConsultasDeTotalesFijas(totales, { saldos, cuentas, extranjeros });
  const reloj = new RelojFijo('2026-03-15');
  const dependencias = { unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(), consultas, tiposDeCambio, reloj };
  return {
    consultas,
    flujo: new ReporteDeFlujoDeEfectivo(dependencias),
    porConcepto: new ReporteDeMovimientosPorConcepto(dependencias),
  };
}

describe('reporte de flujo de efectivo', () => {
  it('sin cuenta son todas las de la empresa y devuelve el control de cuadre', async () => {
    const { flujo, consultas } = armar([totalesDe({ entradas: '50.00' })]);

    const reporte = await flujo.ejecutar(operador, rango);

    expect(reporte).toMatchObject({ ...rango, cuentaBancariaId: null });
    expect(reporte.control).toMatchObject({ saldoAlInicio: '100.00', saldoAlFinal: '150.00', cuadra: true });
    expect(consultas.filtros).toEqual([{ ...rango, sinTarjetas: true }]);
  });

  it('con una cuenta que no es de la empresa responde que no existe', async () => {
    const { flujo } = armar([]);

    await expect(flujo.ejecutar(operador, { ...rango, cuentaBancariaId: 'ajena' })).rejects.toBeInstanceOf(
      RecursoNoEncontrado,
    );
  });
});

describe('flujo de efectivo con cuentas en dólares', () => {
  /** USD: 100 al inicio (costó Q700) y 150 al final (costó Q1,100); a 7.5 el 31/01 y 7.6 el 28/02. */
  const dolares: SaldoDeUnaMoneda = {
    moneda: 'USD',
    alInicio: '100.00',
    alInicioEnQuetzales: '700.00',
    alFinal: '150.00',
    alFinalEnQuetzales: '1100.00',
  };
  const tipos = () => new TiposDeCambioFijos({ USD: { referencia: '7.6' } });

  it('lleva los saldos al tipo de cierre, muestra el efecto del tipo y cuadra', async () => {
    const { flujo } = armar([totalesDe({ entradas: '400.00' })], { extranjeros: [dolares], tiposDeCambio: tipos() });

    const reporte = await flujo.ejecutar(operador, rango);

    // Revaluación al inicio: 100 × 7.6 − 700 = 60; al final: 150 × 7.6 − 1,100 = 40; efecto = 40 − 60 = −20.
    expect(reporte.moneda).toBe('GTQ');
    expect(reporte.efectoDelTipoDeCambio).toBe('-20.00');
    expect(reporte.control).toMatchObject({
      saldoAlInicio: '160.00',
      flujoNeto: '400.00',
      efectoDelTipoDeCambio: '-20.00',
      saldoCalculado: '540.00',
      saldoAlFinal: '190.00',
    });
  });

  it('consulta el tipo del día anterior al inicio y el del final, y el de hoy si el final es futuro', async () => {
    const tiposDeCambio = tipos();
    const { flujo } = armar([], { extranjeros: [dolares], tiposDeCambio });

    await flujo.ejecutar(operador, { desde: '2026-03-01', hasta: '2026-03-31' });

    expect(tiposDeCambio.consultas).toEqual([
      { moneda: 'USD', fecha: '2026-02-28' },
      { moneda: 'USD', fecha: '2026-03-15' },
    ]);
  });

  it('sin saldos en moneda extranjera no consulta ningún tipo y el efecto es cero', async () => {
    const tiposDeCambio = tipos();
    const { flujo } = armar([], { tiposDeCambio });

    const reporte = await flujo.ejecutar(operador, rango);

    expect(tiposDeCambio.consultas).toEqual([]);
    expect(reporte.efectoDelTipoDeCambio).toBe('0.00');
  });

  it('no inventa un tipo: sin tipo publicado el reporte lo dice', async () => {
    const { flujo } = armar([], { extranjeros: [dolares], tiposDeCambio: new TiposDeCambioFijos({}) });

    await expect(flujo.ejecutar(operador, rango)).rejects.toBeInstanceOf(TipoDeCambioNoDisponible);
  });
});

describe('reporte de movimientos por concepto', () => {
  it('ordena por nombre, marca los de sistema y suma el total en centavos', async () => {
    const { porConcepto } = armar([
      totalesDe({ conceptoId: 'b', conceptoNombre: 'Viáticos', salidas: '10.10', cantidad: 2 }),
      totalesDe({ conceptoId: 'a', conceptoNombre: 'Ámbar', entradas: '0.20', cantidad: 1, cantidadDeInversos: 1 }),
      totalesDe({
        conceptoId: 's',
        conceptoNombre: 'Sin clasificar',
        claveDeSistema: 'sin_clasificar',
        entradas: '0.10',
      }),
    ]);

    const reporte = await porConcepto.ejecutar(operador, { ...rango, conceptoIds: ['a', 'b'] });

    expect(reporte.conceptos.map((c) => [c.conceptoNombre, c.esDeSistema, c.neto])).toEqual([
      ['Ámbar', false, '0.20'],
      ['Sin clasificar', true, '0.10'],
      ['Viáticos', false, '-10.10'],
    ]);
    expect(reporte).toMatchObject({ entradas: '0.30', salidas: '10.10', neto: '-9.80', cantidad: 4 });
  });

  it('pasa la cuenta y los conceptos elegidos a la consulta', async () => {
    const { porConcepto, consultas } = armar([]);

    await porConcepto.ejecutar(operador, { ...rango, cuentaBancariaId: 'cb-1', conceptoIds: ['a'] });

    expect(consultas.filtros).toEqual([{ ...rango, cuentaBancariaId: 'cb-1', conceptoIds: ['a'] }]);
  });
});
