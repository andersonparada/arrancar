/**
 * CT-ORI-e, las variantes: primer mes «mes siguiente», nota de un ejercicio anterior, nota antes y después del inicio
 * contable y la anulación que espera a que la nota se contabilice.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { enlazarOtrosIngresos } from './soporte/contabilidad-de-modulos.js';
import { armarApertura, cerrarMeses, diferencias, exigir } from './soporte/escenario-de-apertura-de-activos.js';
import { saldosDeLaClase } from './soporte/escenario-de-apertura-de-activos.js';
import { DEPRECIACION } from './soporte/escenario-de-divisiones.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  activoFacturado,
  anular,
  cifrasAl,
  empresaConNotas,
  enElDia,
  iniciarDespues,
  notaGuardada,
  partidasDeLaMejora,
  type EmpresaConNotas,
} from './soporte/escenario-de-notas-con-exceso.js';

const entorno = usarEntornoApi();

beforeAll(() => {
  instalarDestinoFalso();
});

afterAll(() => vi.restoreAllMocks());

describe('con «mes siguiente»', () => {
  it('el exceso cuenta la cuota del mes en curso y al cerrarlo el valor en libros queda en cero', async () => {
    const alta = { usuario: 'notasmessiguiente', desde: '2025-12-01', mesSiguiente: true };
    const e = await empresaConNotas(entorno, alta);
    const activo = await activoFacturado(e, '2025-12-01');
    await enElDia('2026-04-01', () => cerrarMeses(e, '2025-12-01', '2026-01-01', '2026-02-01', '2026-03-01'));

    const nota = await notaGuardada(e, activo, { costo: '11500.00', fecha: '2026-04-10' });
    await enElDia('2026-05-01', () => cerrarMeses(e, '2026-04-01'));

    expect(nota.excesoContable).toBe('3500.00');
    expect(await cifrasAl(e, activo.activoId, '2026-04-01')).toMatchObject({
      acumulada: '500.00',
      valorEnLibros: '0.00',
    });
    expect(await diferencias(e, '2026-04-30')).toEqual([]);
  });
});

describe('anular la nota con meses cerrados sin cuota', () => {
  const cuotasDe = (activoId: string) =>
    comoPropietario<{ cuota: string }>(
      `select concat_ws(' ', periodo, libro, monto) as cuota from activos_fijos.cuotas
        where activo_id = $1 and periodo >= '2026-04-01' order by periodo, libro`,
      [activoId],
    ).then((filas) => filas.map((fila) => fila.cuota));
  const reabrir = async ({ cuenta }: EmpresaConNotas, mes: string) =>
    exigir(await cuenta.propietario.post(`${DEPRECIACION}/${mes}/reabrir`, { motivo: 'Faltó la cuota' }));

  it('se permite; al reabrirlos y cerrarlos de nuevo cada mes tiene su cuota contable y fiscal', async () => {
    const e = await empresaConNotas(entorno, { usuario: 'notasincuotas' });
    const activo = await activoFacturado(e, '2026-01-01');
    await enElDia('2026-04-01', () => cerrarMeses(e, '2026-01-01', '2026-02-01', '2026-03-01'));
    const nota = await notaGuardada(e, activo, { costo: '11500.00', fecha: '2026-04-10' });
    await enElDia('2026-06-01', () => cerrarMeses(e, '2026-04-01', '2026-05-01'));
    expect(await cuotasDe(activo.activoId)).toEqual([]);

    exigir(await anular(e, nota.id, '2026-06-05'));
    await enElDia('2026-06-05', async () => {
      await reabrir(e, '2026-05-01');
      await reabrir(e, '2026-04-01');
      await cerrarMeses(e, '2026-04-01', '2026-05-01');
    });

    expect(await cuotasDe(activo.activoId)).toEqual([
      '2026-04-01 contable 1000.00',
      '2026-04-01 fiscal 200.00',
      '2026-05-01 contable 1000.00',
      '2026-05-01 fiscal 200.00',
    ]);
  });
});

describe('nota de un ejercicio anterior', () => {
  it('al anularla en este, el cargo va a ajustes de ejercicios anteriores', async () => {
    const e = await empresaConNotas(entorno, { usuario: 'notasdeotroanio', desde: '2025-01-01' });
    const activo = await activoFacturado(e, '2025-01-01');
    await enElDia('2025-04-01', () => cerrarMeses(e, '2025-01-01', '2025-02-01', '2025-03-01'));
    const nota = await notaGuardada(e, activo, { costo: '11500.00', fecha: '2025-04-10' });

    exigir(await anular(e, nota.id, '2026-05-05'));

    const lineas = (await partidasDeLaMejora(e, nota.id)).filter((linea) => linea.fecha === '2026-05-05');
    expect(lineas).toEqual([
      { fecha: '2026-05-05', cuenta: 'Depreciación acumulada', monto: -250_000 },
      { fecha: '2026-05-05', cuenta: 'Ajustes de otros años', monto: 250_000 },
    ]);
  });
});

describe('la nota y el inicio de la contabilidad', () => {
  const tresMeses = (e: EmpresaConNotas) =>
    enElDia('2026-04-01', () => cerrarMeses(e, '2026-01-01', '2026-02-01', '2026-03-01'));
  const NOTA = { costo: '11500.00', fecha: '2026-04-10' };

  it('una nota anterior al inicio entra rebajada en la apertura y su anulación carga apertura por regularizar', async () => {
    const e = await empresaConNotas(entorno, { usuario: 'notaantesdeinicio', contabilidadDespues: true });
    const activo = await activoFacturado(e, '2026-01-01');
    await tresMeses(e);
    const nota = await notaGuardada(e, activo, NOTA);
    await enElDia('2026-05-01', () => cerrarMeses(e, '2026-04-01'));

    await iniciarDespues(e, '2026-05-01');
    await armarApertura(e);

    expect(await saldosDeLaClase(e, '2026-05-01')).toEqual({ costo: 50_000, acumulada: 50_000 });
    exigir(await anular(e, nota.id, '2026-05-05'));
    // Los hechos anteriores al inicio se resuelven al reprocesar la bandeja.
    exigir(await e.cuenta.propietario.post('/api/contabilidad/hechos/reprocesar', {}));
    const lineas = await partidasDeLaMejora(e, nota.id);
    expect(lineas.map(({ cuenta, monto }) => [cuenta, monto])).toEqual([
      ['Depreciación acumulada', -250_000],
      ['Apertura por regularizar', 250_000],
    ]);
    expect(await diferencias(e, '2026-05-05')).toEqual([]);
  });

  it('una nota posterior al inicio lleva su partida sobre la apertura sin rebaja', async () => {
    const e = await empresaConNotas(entorno, { usuario: 'notadespuesdeinicio', contabilidadDespues: true });
    const activo = await activoFacturado(e, '2026-01-01');
    await tresMeses(e);
    await iniciarDespues(e, '2026-04-01');
    await armarApertura(e);
    expect(await saldosDeLaClase(e, '2026-04-01')).toEqual({ costo: 1_200_000, acumulada: 300_000 });

    const nota = await notaGuardada(e, activo, NOTA);

    expect(await partidasDeLaMejora(e, nota.id)).toHaveLength(4);
    expect(await saldosDeLaClase(e, '2026-04-10')).toEqual({ costo: 50_000, acumulada: 50_000 });
    expect(await diferencias(e, '2026-04-10')).toEqual([]);
  });
});

describe('la nota sin contabilizar', () => {
  it('la anulación espera; al enlazar y reprocesar se contabilizan las dos', async () => {
    const e = await empresaConNotas(entorno, { usuario: 'notassinenlace', sinOtrosIngresos: true });
    const activo = await activoFacturado(e, '2026-01-01');
    await enElDia('2026-04-01', () => cerrarMeses(e, '2026-01-01', '2026-02-01', '2026-03-01'));
    const nota = await notaGuardada(e, activo, { costo: '11500.00', fecha: '2026-04-10' });
    exigir(await anular(e, nota.id, '2026-05-05'));

    expect(await partidasDeLaMejora(e, nota.id)).toEqual([]);
    await enlazarOtrosIngresos(e.cuenta.propietario);
    exigir(await e.cuenta.propietario.post('/api/contabilidad/hechos/reprocesar', {}));

    const otros = (await partidasDeLaMejora(e, nota.id)).filter((linea) => linea.cuenta === 'Otros ingresos');
    expect(otros.map(({ fecha, monto }) => [fecha, monto])).toEqual([
      ['2026-04-10', -250_000],
      ['2026-05-05', 250_000],
    ]);
  });
});
