/**
 * CT-ORI-b: una división cuenta en un corte si está vigente y su fecha no pasa de él, sin importar desde qué mes rigen las
 * cuotas nuevas (`periodo`). Dividir reclasifica dentro del auxiliar y no lleva partida: el total de la clase no cambia.
 */
import { beforeAll, describe, expect, it } from 'vitest';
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
import { baja } from './soporte/escenario-de-bajas-de-activos.js';
import { dividir } from './soporte/escenario-de-divisiones.js';

const entorno = usarEntornoApi();

async function separarDos({ cuenta }: EmpresaDeApertura, activoId: string, fecha: string) {
  const division = await dividir(cuenta, activoId, { cantidad: 2, fecha });
  exigir(division, 201);
  return division.cuerpo as { activoNuevoId: string; periodo: string };
}

/** El mayor iguala al auxiliar en la fecha, con esos saldos de la clase. */
async function cuadraCon(empresa: EmpresaDeApertura, fecha: string, saldos: { costo: number; acumulada: number }) {
  expect(await saldosDeLaClase(empresa, fecha)).toEqual(saldos);
  expect(await diferencias(empresa, fecha)).toEqual([]);
}

describe('caso A: «mes siguiente», dividido el mes de la puesta en uso', () => {
  let empresa: EmpresaDeApertura;

  beforeAll(async () => {
    empresa = await empresaDeApertura(entorno, { usuario: 'aperturadiva', desde: '2026-10-01', mesSiguiente: true });
    const grupo = { fecha: '2026-10-05', monto: '1200.00', cantidad: 4, enUso: '2026-10-05' };
    const id = await activoCon(empresa, grupo);
    expect((await separarDos(empresa, id, '2026-10-20')).periodo).toBe('2026-11-01');
    await cerrarMeses(empresa, '2026-10-01');
    await iniciarContabilidad(empresa, '2026-11-01');
    await armarApertura(empresa);
  });

  it('la apertura lleva el costo completo y noviembre deprecia los dos activos', async () => {
    await cuadraCon(empresa, '2026-11-01', { costo: 120_000, acumulada: 0 });
    await cerrarMeses(empresa, '2026-11-01');
    await cuadraCon(empresa, '2026-11-30', { costo: 120_000, acumulada: 10_000 });
  });

  it('el reporte al corte de octubre trae los dos activos, que suman el total en cada libro', async () => {
    expect(await registroAl(empresa, '2026-10-01')).toEqual({ activos: 2, costo: '1200.00', baseFiscal: '1200.00' });
  });
});

describe.each([
  { caso: 'B: dividido antes del corte, a mitad de mes', usuario: 'aperturadivb', fecha: '2026-03-10' },
  { caso: 'C: dividido después del corte, el mismo mes', usuario: 'aperturadivc', fecha: '2026-03-20' },
])('caso $caso', ({ usuario, fecha }) => {
  let empresa: EmpresaDeApertura;

  beforeAll(async () => {
    empresa = await empresaDeApertura(entorno, { usuario, desde: '2026-01-01' });
    const grupo = { fecha: '2026-01-05', monto: '1200.00', cantidad: 4, enUso: '2026-01-10' };
    const id = await activoCon(empresa, grupo);
    await cerrarMeses(empresa, '2026-01-01', '2026-02-01');
    await separarDos(empresa, id, fecha);
    await iniciarContabilidad(empresa, '2026-03-16');
    await armarApertura(empresa);
  });

  it('el total de la clase no cambia en la apertura ni al fin de marzo', async () => {
    await cuadraCon(empresa, '2026-03-16', { costo: 120_000, acumulada: 20_000 });
    await cerrarMeses(empresa, '2026-03-01');
    await cuadraCon(empresa, '2026-03-31', { costo: 120_000, acumulada: 30_000 });
  });
});

/** Enero a septiembre cerrados a Q50.00; en octubre, mejora de Q280.00 el 10, separadas el 20 y dadas de baja el 25. */
async function grupoConMejora(usuario: string) {
  const empresa = await empresaDeApertura(entorno, { usuario, desde: '2025-12-01', mesSiguiente: true });
  const grupo = { fecha: '2025-12-05', monto: '1200.00', cantidad: 4, enUso: '2025-12-10', meses: 24 };
  const id = await activoCon(empresa, grupo);
  const meses = Array.from({ length: 9 }, (_, mes) => `2026-0${mes + 1}-01`);
  meses.unshift('2025-12-01');
  await cerrarMeses(empresa, ...meses);
  return { empresa, id };
}

async function mejorarSepararYDarDeBaja(empresa: EmpresaDeApertura, activoId: string): Promise<void> {
  const { propietario } = empresa.cuenta;
  const mejora = {
    ...{ activoId, clase: 'mejora', fecha: '2026-10-10', descripcion: 'Tapizado nuevo', lineas: [] },
    costosManuales: [
      { contrapartida: 'compra_sin_factura', claseDeCosto: 'otro', monto: '280.00', documentoDeSoporte: 'Factura 55' },
    ],
  };
  exigir(await propietario.post('/api/activos-fijos/mejoras', mejora), 201);
  const { activoNuevoId } = await separarDos(empresa, activoId, '2026-10-20');
  exigir(await propietario.post('/api/activos-fijos/bajas', baja(activoNuevoId, { fecha: '2026-10-25' })), 201);
}

describe('caso D: lo separado se dio de baja antes del corte', () => {
  it('la apertura lleva solo lo que quedó en el origen', async () => {
    const { empresa, id } = await grupoConMejora('aperturadivd');
    await mejorarSepararYDarDeBaja(empresa, id);
    await cerrarMeses(empresa, '2026-10-01');
    await iniciarContabilidad(empresa, '2026-11-01');
    await armarApertura(empresa);

    await cuadraCon(empresa, '2026-11-01', { costo: 74_000, acumulada: 25_000 });
    await cerrarMeses(empresa, '2026-11-01');
    await cuadraCon(empresa, '2026-11-30', { costo: 74_000, acumulada: 28_500 });
  });

  it('con la contabilidad iniciada antes de esos hechos, costo y acumulada cuadran al 31 de octubre', async () => {
    const { empresa, id } = await grupoConMejora('aperturadivcuadra');
    await iniciarContabilidad(empresa, '2026-10-01');
    await armarApertura(empresa);
    await mejorarSepararYDarDeBaja(empresa, id);
    await cerrarMeses(empresa, '2026-10-01');

    await cuadraCon(empresa, '2026-10-31', { costo: 74_000, acumulada: 25_000 });
  });
});
