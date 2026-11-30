import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { RangoDeFechasInvalido } from '../../../dominio/reportes/errores-de-reportes.js';
import { armarDependenciasDeEstados } from '../../../pruebas/dobles-de-estados.js';
import { VerBalanceGeneral } from './ver-balance-general.js';
import { VerCambiosEnElPatrimonio } from './ver-cambios-en-el-patrimonio.js';
import { VerEstadoDeResultados } from './ver-estado-de-resultados.js';
import { VerFlujoDeEfectivo } from './ver-flujo-de-efectivo.js';
import { VerLibroDeInventarios } from './ver-libro-de-inventarios.js';

const operador = operadorDePrueba();

/** Debe − Haber de cada cuenta de una empresa pequeña en 2026; suman cero (utilidad: Q21,000.00). */
const SALDOS_DE_2026 = new Map<string, number>([
  ['caja', 4_000_000],
  ['clientes', 5_000_000],
  ['equipo', 6_000_000],
  ['depreciacion', -600_000],
  ['proveedores', -300_000],
  ['prestamo', -2_000_000],
  ['capital', -10_000_000],
  ['ventas', -5_000_000],
  ['gastos', 2_000_000],
  ['gasto-depreciacion', 600_000],
  ['isr', 300_000],
]);

let escenario: Awaited<ReturnType<typeof armarDependenciasDeEstados>>;

beforeEach(async () => {
  escenario = await armarDependenciasDeEstados();
  const { consultas } = escenario;
  consultas.saldosPorCorte.set('2026-12-31', SALDOS_DE_2026);
  consultas.movimientosPorRango.set('2026-01-01|2026-12-31', SALDOS_DE_2026);
});

describe('VerBalanceGeneral', () => {
  it('trae el balance con comparativo, rótulo del marco y firmantes del inicio', async () => {
    const balance = await new VerBalanceGeneral(escenario.dependencias).ejecutar(operador, { corte: '2026-12-31' });

    expect(balance).toMatchObject({
      corte: '2026-12-31',
      corteAnterior: '2025-12-31',
      ejercicio: 2026,
      marco: 'niif_pymes',
      edicion: '2015',
      rotulo: 'Preparados conforme a la NIIF para las Pymes (IASB), edición 2015',
      firmantes: { representante: 'Ana Pérez', contador: 'Luis Gómez', registroDelContador: '1234' },
      totalActivo: { actual: '144000.00', anterior: '0.00' },
      totalPasivo: { actual: '23000.00', anterior: '0.00' },
      totalPatrimonio: { actual: '121000.00', anterior: '0.00' },
      cuadra: true,
    });
  });

  it('quita los rubros en cero en los dos períodos y deja los que tienen cifra en alguno', async () => {
    const balance = await new VerBalanceGeneral(escenario.dependencias).ejecutar(operador, { corte: '2026-12-31' });

    const claves = balance.secciones.flatMap((s) => s.filas.map((f) => f.clave));

    expect(claves).toEqual([
      'efectivo',
      'cuentas_por_cobrar',
      'propiedad_planta_y_equipo',
      'proveedores',
      'prestamos_largo_plazo',
      'capital',
      'resultado_del_ejercicio',
    ]);
  });

  it('el resultado de un ejercicio sin cerrar pasa a resultados acumulados al año siguiente', async () => {
    escenario.consultas.saldosPorCorte.set('2027-03-31', SALDOS_DE_2026);

    const balance = await new VerBalanceGeneral(escenario.dependencias).ejecutar(operador, { corte: '2027-03-31' });

    const patrimonio = balance.secciones.find((s) => s.clave === 'patrimonio')!;
    expect(patrimonio.filas.find((f) => f.clave === 'resultados_acumulados')?.actual).toBe('21000.00');
    expect(balance.cuadra).toBe(true);
  });

  it('con un marco fijado para el ejercicio, el rótulo es el de esa fila', async () => {
    escenario.marcos.filas = [{ desdeEjercicio: 2026, marco: 'base_fiscal', edicion: null }];

    const balance = await new VerBalanceGeneral(escenario.dependencias).ejecutar(operador, { corte: '2026-12-31' });

    expect(balance).toMatchObject({ marco: 'base_fiscal', edicion: null, rotulo: 'Preparados sobre base fiscal' });
  });

  it('sin inicio de contabilidad los firmantes quedan en blanco', async () => {
    escenario.inicios.vaciar();

    const balance = await new VerBalanceGeneral(escenario.dependencias).ejecutar(operador, { corte: '2026-12-31' });

    expect(balance.firmantes).toEqual({ representante: null, contador: null, registroDelContador: null });
  });
});

describe('VerEstadoDeResultados', () => {
  it('trae las utilidades y pide los movimientos sin la partida de cierre', async () => {
    const estado = await new VerEstadoDeResultados(escenario.dependencias).ejecutar(operador, {
      desde: '2026-01-01',
      hasta: '2026-12-31',
    });

    expect(estado.hastaAnterior).toBe('2025-12-31');
    expect(estado.utilidades.map((u) => [u.clave, u.actual, u.anterior])).toEqual([
      ['utilidad_bruta', '50000.00', '0.00'],
      ['utilidad_de_operacion', '24000.00', '0.00'],
      ['utilidad_antes_del_isr', '24000.00', '0.00'],
      ['utilidad_neta', '21000.00', '0.00'],
    ]);
    expect(escenario.consultas.rangosConCierre).toEqual([]);
    expect(escenario.consultas.rangosConApertura).toEqual(['2026-01-01|2026-12-31', '2025-01-01|2025-12-31']);
  });

  it('rechaza un rango al revés', async () => {
    await expect(
      new VerEstadoDeResultados(escenario.dependencias).ejecutar(operador, {
        desde: '2026-02-01',
        hasta: '2026-01-01',
      }),
    ).rejects.toBeInstanceOf(RangoDeFechasInvalido);
  });
});

describe('VerFlujoDeEfectivo', () => {
  it('cuadra con lo que tenían las cuentas de efectivo y reparte por actividad', async () => {
    escenario.consultas.saldosPorCorte.set('2025-12-31', new Map());

    const flujo = await new VerFlujoDeEfectivo(escenario.dependencias).ejecutar(operador, {
      desde: '2026-01-01',
      hasta: '2026-12-31',
    });

    expect(flujo).toMatchObject({
      operacion: { actual: '-20000.00' },
      inversion: { actual: '-60000.00' },
      financiamiento: { actual: '120000.00' },
      variacionDelEfectivo: { actual: '40000.00' },
      efectivoAlInicio: { actual: '0.00' },
      efectivoAlFinal: { actual: '40000.00' },
      cuadra: true,
    });
  });

  it('avisa que no cuadra si las cuentas de efectivo tuvieron otro movimiento', async () => {
    escenario.consultas.saldosPorCorte.set('2026-12-31', new Map([['caja', 1]]));

    const flujo = await new VerFlujoDeEfectivo(escenario.dependencias).ejecutar(operador, {
      desde: '2026-01-01',
      hasta: '2026-12-31',
    });

    expect(flujo.cuadra).toBe(false);
  });
});

describe('VerCambiosEnElPatrimonio', () => {
  it('trae lo que había, la variación y lo que hay en cada rubro del patrimonio', async () => {
    const cambios = await new VerCambiosEnElPatrimonio(escenario.dependencias).ejecutar(operador, { ejercicio: 2026 });

    expect(cambios).toMatchObject({ desde: '2026-01-01', hasta: '2026-12-31' });
    expect(cambios.filas.find((f) => f.clave === 'capital')).toMatchObject({
      inicial: '0.00',
      variacion: '100000.00',
      final: '100000.00',
    });
    expect(cambios.total).toEqual({ inicial: '0.00', variacion: '121000.00', final: '121000.00' });
  });
});

describe('VerLibroDeInventarios', () => {
  beforeEach(() => {
    escenario.consultas.apertura = new Map([
      ['caja', 100_000],
      ['capital', -100_000],
    ]);
  });

  it('en el ejercicio del inicio trae el inventario inicial de la apertura y el balance detallado al cierre', async () => {
    const libro = await new VerLibroDeInventarios(escenario.dependencias).ejecutar(operador, { ejercicio: 2026 });

    expect(libro.fechaDeInicio).toBe('2026-01-01');
    expect(libro.inventarioInicial).toMatchObject({ fecha: '2026-01-01', cuadra: true });
    expect(libro.inventarioInicial!.grupos[0]!.total).toBe('1000.00');
    expect(libro.balanceDetallado.fecha).toBe('2026-12-31');
    expect(libro.balanceDetallado.grupos[0]!.total).toBe('144000.00');
    expect(libro.balanceDetallado.cuadra).toBe(true);
    expect(libro.firmantes.contador).toBe('Luis Gómez');
    expect(libro.rotulo).toContain('NIIF');
  });

  it('en otro ejercicio no hay inventario inicial', async () => {
    const libro = await new VerLibroDeInventarios(escenario.dependencias).ejecutar(operador, { ejercicio: 2027 });

    expect(libro.inventarioInicial).toBeNull();
    expect(libro.ejercicio).toBe(2027);
  });
});
