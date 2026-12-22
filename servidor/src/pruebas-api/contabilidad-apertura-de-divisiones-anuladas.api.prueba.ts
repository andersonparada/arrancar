/**
 * CT-ORI-b, caso E: el costo de una división anulada no cuenta en ningún corte, aunque se anule después de él. Ni la
 * división ni su anulación llevan partida y al anular se borra el activo nuevo: nadie más tendría ese costo.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  activoCon,
  armarApertura,
  cerrarMeses,
  diferencias,
  empresaDeApertura,
  exigir,
  iniciarContabilidad,
  registroAl,
  saldosDeLaClase,
  type EmpresaDeApertura,
} from './soporte/escenario-de-apertura-de-activos.js';
import { DIVISIONES, dividir } from './soporte/escenario-de-divisiones.js';

const entorno = usarEntornoApi();

/** Anula la división con el reloj del servidor en el 5 de noviembre, después del corte. */
async function anularEnNoviembre({ cuenta }: EmpresaDeApertura, divisionId: string): Promise<void> {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-05T18:00:00Z') });
  try {
    exigir(await cuenta.propietario.post(`${DIVISIONES}/${divisionId}/anular`, { motivo: 'Fue un error' }));
  } finally {
    vi.useRealTimers();
  }
}

describe('caso E: división anulada después del corte', () => {
  let empresa: EmpresaDeApertura;

  beforeAll(async () => {
    empresa = await empresaDeApertura(entorno, { usuario: 'aperturadive', desde: '2026-10-01', mesSiguiente: true });
    const grupo = { fecha: '2026-10-05', monto: '1200.00', cantidad: 4, enUso: '2026-10-05' };
    const id = await activoCon(empresa, grupo);
    const division = await dividir(empresa.cuenta, id, { cantidad: 2, fecha: '2026-10-20' });
    exigir(division, 201);
    await anularEnNoviembre(empresa, division.cuerpo.id as string);
    await cerrarMeses(empresa, '2026-10-01');
    await iniciarContabilidad(empresa, '2026-11-01');
    await armarApertura(empresa);
  });

  it('el reporte al corte de octubre trae un solo activo con todo el costo', async () => {
    expect(await registroAl(empresa, '2026-10-01')).toEqual({ activos: 1, costo: '1200.00', baseFiscal: '1200.00' });
  });

  it('la apertura lleva el costo completo y noviembre lo deprecia en un solo activo', async () => {
    expect(await saldosDeLaClase(empresa, '2026-11-01')).toEqual({ costo: 120_000, acumulada: 0 });
    expect(await diferencias(empresa, '2026-11-01')).toEqual([]);

    await cerrarMeses(empresa, '2026-11-01');

    expect(await saldosDeLaClase(empresa, '2026-11-30')).toEqual({ costo: 120_000, acumulada: 10_000 });
    expect(await diferencias(empresa, '2026-11-30')).toEqual([]);
  });
});
