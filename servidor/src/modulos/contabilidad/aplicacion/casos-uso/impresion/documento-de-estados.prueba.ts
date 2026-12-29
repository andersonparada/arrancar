import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { armarDependenciasDeEstados } from '../../../pruebas/dobles-de-estados.js';
import { cuerpoDelBalanceGeneral, cuerpoDelEstadoDeResultados } from '../../exportacion/hojas-de-estados.js';
import { VerBalanceGeneral } from '../estados/ver-balance-general.js';
import { VerCambiosEnElPatrimonio } from '../estados/ver-cambios-en-el-patrimonio.js';
import { VerEstadoDeResultados } from '../estados/ver-estado-de-resultados.js';
import { VerFlujoDeEfectivo } from '../estados/ver-flujo-de-efectivo.js';
import { documentoDeEstados, type EstadosParaImprimir } from './documento-de-estados.js';

const operador = operadorDePrueba();
const RANGO = { desde: '2026-01-01', hasta: '2026-12-31' };

/** Capital 100,000; ventas 50,000 y gastos 70,000 (pérdida); una cuenta por cobrar sin clase de flujo. */
const SALDOS = new Map([
  ['caja', 7_000_000],
  ['clientes', 1_000_000],
  ['capital', -10_000_000],
  ['ventas', -5_000_000],
  ['gastos', 7_000_000],
]);

async function estadosDeEjemplo(omitirRubrosEnCero: boolean): Promise<EstadosParaImprimir> {
  const { dependencias, consultas } = await armarDependenciasDeEstados();
  consultas.cuentasDeLaEmpresa = consultas.cuentasDeLaEmpresa.map((cuenta) =>
    cuenta.id === 'clientes' ? { ...cuenta, claseDeFlujo: null } : cuenta,
  );
  consultas.saldosPorCorte.set(RANGO.hasta, SALDOS);
  consultas.movimientosPorRango.set(`${RANGO.desde}|${RANGO.hasta}`, SALDOS);
  return {
    balance: await new VerBalanceGeneral(dependencias).ejecutar(operador, { corte: RANGO.hasta }),
    resultados: await new VerEstadoDeResultados(dependencias).ejecutar(operador, RANGO),
    flujo: await new VerFlujoDeEfectivo(dependencias).ejecutar(operador, RANGO),
    patrimonio: await new VerCambiosEnElPatrimonio(dependencias).ejecutar(operador, { ejercicio: 2026 }),
    omitirRubrosEnCero,
  };
}

const imprimir = (estados: EstadosParaImprimir) =>
  documentoDeEstados({ ejercicio: 2026, desdeMes: 1, hastaMes: 12, estados });

const conceptos = (filas: { celdas: unknown[] }[]) => filas.map((fila) => String(fila.celdas[0]).trim());

let estados: EstadosParaImprimir;

beforeEach(async () => {
  estados = await estadosDeEjemplo(true);
});

describe('el Libro de Estados Financieros', () => {
  it('lleva las notas del balance junto a las de los demás estados', () => {
    const balance = { ...estados.balance, notas: ['Revise «Otros activos»: sale en negativo.'] };
    const notas = imprimir({ ...estados, balance }).bloques.find((bloque) => bloque.titulo === 'Notas')!;

    expect(conceptos(notas.filas)).toContain('Balance general: Revise «Otros activos»: sale en negativo.');
  });

  it('va balance, resultados, patrimonio, flujo y firmas', () => {
    expect(imprimir(estados).bloques.map((b) => b.titulo)).toEqual([
      'Balance general (estado de situación financiera)',
      'Estado de resultados',
      'Estado de cambios en el patrimonio',
      'Flujo de efectivo (método indirecto)',
      'Firmas',
    ]);
  });

  it('el balance suma el pasivo y el patrimonio, con el total del patrimonio una sola vez', () => {
    const nombres = conceptos(imprimir(estados).bloques[0]!.filas);

    expect(nombres.slice(0, 2)).toEqual(['ACTIVO', 'Activo corriente']);
    expect(nombres.filter((n) => n === 'TOTAL PATRIMONIO')).toHaveLength(1);
    expect(nombres.slice(-2)).toEqual(['TOTAL PATRIMONIO', 'TOTAL PASIVO Y PATRIMONIO']);
    expect(imprimir(estados).bloques[0]!.filas.at(-1)!.celdas[1]).toBe('80,000.00');
  });

  it('cada resultado va tras lo que lo forma y lo negativo se llama pérdida', () => {
    const nombres = conceptos(imprimir(estados).bloques[1]!.filas);

    expect(nombres.filter((n) => n === n.toUpperCase())).toEqual([
      'UTILIDAD BRUTA',
      'PÉRDIDA DE OPERACIÓN',
      'PÉRDIDA ANTES DEL ISR',
      'PÉRDIDA NETA DEL PERÍODO',
    ]);
  });

  it('el flujo muestra las cuentas sin clase de flujo, igual que la pantalla', () => {
    expect(conceptos(imprimir(estados).bloques[3]!.filas)).toContain('Cuentas sin clase de flujo');
  });

  it('pantalla, Excel e impreso llevan el mismo orden', () => {
    const impreso = imprimir({ ...estados, omitirRubrosEnCero: false }).bloques;

    expect(conceptos(impreso[0]!.filas)).toEqual(conceptos(cuerpoDelBalanceGeneral(estados.balance).filas));
    expect(conceptos(impreso[1]!.filas)).toEqual(conceptos(cuerpoDelEstadoDeResultados(estados.resultados).filas));
  });

  it('omite los rubros en cero si la empresa lo quiere, sin quitar totales ni utilidades', () => {
    const [sinCeros, todos] = [true, false].map(
      (omitirRubrosEnCero) => imprimir({ ...estados, omitirRubrosEnCero }).bloques,
    );

    expect(todos![2]!.filas.length).toBeGreaterThan(sinCeros![2]!.filas.length);
    expect(conceptos(sinCeros![2]!.filas)).toEqual(['Capital', 'Resultado del ejercicio', 'Total']);
    expect(conceptos(sinCeros![1]!.filas)).not.toContain('Impuesto sobre la renta');
    expect(conceptos(sinCeros![1]!.filas)).toContain('UTILIDAD BRUTA');
    expect(conceptos(sinCeros![3]!.filas)).toContain('Total actividades de inversión');
  });
});
