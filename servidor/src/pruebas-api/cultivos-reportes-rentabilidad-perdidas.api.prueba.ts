/**
 * CU-10 (respuesta del 2026-12-21: la pérdida en la rentabilidad por parcela): el costo neto de cada parcela es su costo
 * menos la parte de lo registrado como pérdida (por superficie, con resto mayor, solo vigentes y hasta `hasta`).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS, crearParcelaSembrable, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';
import { armarEscenarioDeLotes, type EscenarioDeLotes } from './soporte/escenario-de-lotes-vendidos.js';
import { leerReporte, RUTA_DE_REPORTES } from './soporte/escenario-de-reportes-de-cultivos.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let x: EscenarioDeLotes;
let propietario: ClienteApi;
let contador = 0;

interface CicloDePerdidas {
  cicloId: string;
  codigo: string;
  /** Las parcelas con su superficie en m², en el orden pedido. */
  parcelas: Array<{ parcelaId: string; codigo: string; m2: string }>;
}

/** Un ciclo con las manzanas pedidas por parcela, Q20.00 de insumos a todo el ciclo; la cosecha va después de la pérdida, que pide saldo en proceso. */
async function cicloCon(manzanas: string[]): Promise<CicloDePerdidas> {
  contador += 1;
  const codigo = `PER-${contador}`;
  const ids = await Promise.all(
    manzanas.map((_, i) => crearParcelaSembrable(x.siembras, { codigo: `${codigo}-${i}`, uso: 'cultivo_anual' })),
  );
  const cuerpo = cuerpoDeCiclo(x.siembras, ids[0]!, {
    codigo,
    parcelas: ids.map((parcelaId, i) => ({ parcelaId, cantidad: manzanas[i], unidad: 'manzana' })),
  });
  const creado = await propietario.post(RUTA_DE_CICLOS, cuerpo);
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const cicloId = creado.cuerpo.id as string;
  const ficha = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo.parcelas as Array<
    Record<string, string>
  >;
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    ...{ cicloId, fecha: '2026-05-10', bodegaId: x.bodegaId, rubroId: x.rubroId },
    renglones: [{ articuloId: x.insumoId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  return {
    cicloId,
    codigo,
    parcelas: ids.map((parcelaId, i) => ({
      parcelaId,
      codigo: `${codigo}-${i}`,
      m2: ficha.find((f) => f.parcelaId === parcelaId)!.areaSembradaM2!,
    })),
  };
}

async function cosecharEn({ cicloId, parcelas }: CicloDePerdidas): Promise<void> {
  const cosecha = await propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId, fecha: '2026-09-20', bodegaId: x.bodegaId, parcelaId: parcelas[0]!.parcelaId },
    renglones: [{ articuloId: x.maizId, cantidad: '10', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
}

/** Registra una pérdida de granizo de `monto` en las parcelas dadas, con su superficie en m². */
async function perder(
  ciclo: CicloDePerdidas,
  { monto, parcelas, fecha = '2026-09-15' }: { monto: string; parcelas: Array<[number, string]>; fecha?: string },
): Promise<string> {
  const creada = await propietario.post('/api/cultivos/perdidas', {
    ...{
      cicloId: ciclo.cicloId,
      fecha,
      causa: 'granizo',
      monto,
      soporte: 'acta_notarial',
      referenciaDelSoporte: 'A-1',
    },
    parcelas: parcelas.map(([i, superficieM2]) => ({ parcelaId: ciclo.parcelas[i]!.parcelaId, superficieM2 })),
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

async function filasDe(ciclo: CicloDePerdidas, hasta?: string) {
  const reporte =
    hasta === undefined
      ? await leerReporte('rentabilidad', propietario)
      : (await propietario.get(`${RUTA_DE_REPORTES}/rentabilidad?desde=2026-01-01&hasta=${hasta}`)).cuerpo;
  const filas = reporte.secciones.find((s: { clave: string }) => s.clave === 'por-parcela')!.filas as Array<
    Record<string, string | null>
  >;
  return ciclo.parcelas.map((p) => filas.find((f) => f.parcela === p.codigo)!);
}

beforeAll(async () => {
  x = await armarEscenarioDeLotes(entorno, 'Con pérdidas');
  propietario = x.propietario;
});

describe('la pérdida en la rentabilidad por parcela', () => {
  it('con una sola pérdida en dos parcelas de distinta superficie, cada una recibe su parte y la suma cuadra con el cierre', async () => {
    const ciclo = await cicloCon(['0.25', '0.75']);
    await perder(ciclo, { monto: '10.00', parcelas: ciclo.parcelas.map((p, i) => [i, p.m2] as [number, string]) });

    await cosecharEn(ciclo);
    const [a, b] = await filasDe(ciclo);
    expect(a).toMatchObject({ costoAcumulado: '5.00', perdidaRegistrada: '2.50', costoNeto: '2.50' });
    expect(b).toMatchObject({ costoAcumulado: '15.00', perdidaRegistrada: '7.50', costoNeto: '7.50' });
    expect(a!.costoPorUnidad).toBe('0.25');

    const cierre = await propietario.post(`${RUTA_DE_CICLOS}/${ciclo.cicloId}/cerrar`, { fecha: '2026-09-30' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    const { costoReal, perdidas } = cierre.cuerpo.cierre as { costoReal: string; perdidas: string };
    const netos = [a, b].reduce((suma, f) => suma + Number(f!.costoNeto), 0);
    expect(netos).toBeCloseTo(Number(costoReal) - Number(perdidas), 2);
  });

  it('con el resto mayor, las partes suman el monto de la pérdida', async () => {
    const ciclo = await cicloCon(['0.3', '0.3', '0.3']);
    await perder(ciclo, { monto: '0.10', parcelas: ciclo.parcelas.map((p, i) => [i, p.m2] as [number, string]) });

    await cosecharEn(ciclo);
    const partes = (await filasDe(ciclo)).map((f) => Math.round(Number(f!.perdidaRegistrada) * 100));
    expect(partes.reduce((s, n) => s + n, 0)).toBe(10);
    expect(Math.max(...partes) - Math.min(...partes)).toBeLessThanOrEqual(1);
  });

  it('el granizo en una de dos parcelas iguales no cambia a la otra', async () => {
    const ciclo = await cicloCon(['0.5', '0.5']);
    await perder(ciclo, { monto: '4.00', parcelas: [[0, (Number(ciclo.parcelas[0]!.m2) / 2).toFixed(2)]] });

    await cosecharEn(ciclo);
    const [a, b] = await filasDe(ciclo);
    expect(a).toMatchObject({ costoAcumulado: '10.00', perdidaRegistrada: '4.00', costoNeto: '6.00' });
    expect(b).toMatchObject({ costoAcumulado: '10.00', perdidaRegistrada: '0.00', costoNeto: '10.00' });
    expect(a!.marca ?? '').not.toContain('Pérdida total');
  });

  it('una parcela perdida por completo y sin cosecha sale con «Pérdida total» y sin margen', async () => {
    const ciclo = await cicloCon(['0.5', '0.5']);
    await perder(ciclo, { monto: '6.00', parcelas: [[1, ciclo.parcelas[1]!.m2]] });

    await cosecharEn(ciclo);
    const [a, b] = await filasDe(ciclo);
    expect(b).toMatchObject({ marca: expect.stringContaining('Pérdida total'), margen: null, costoNeto: '4.00' });
    expect(b!.marca).not.toContain('Sin cosecha');
    expect(a!.marca ?? '').not.toContain('Pérdida total');
  });

  it('una pérdida anulada no resta nada', async () => {
    const ciclo = await cicloCon(['0.5', '0.5']);
    const id = await perder(ciclo, { monto: '6.00', parcelas: [[1, ciclo.parcelas[1]!.m2]] });
    const anulada = await propietario.post(`/api/cultivos/perdidas/${id}/anular`, { motivo: 'Se anotó por error' });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);

    await cosecharEn(ciclo);
    const [, b] = await filasDe(ciclo);
    expect(b).toMatchObject({
      perdidaRegistrada: '0.00',
      costoNeto: '10.00',
      marca: expect.stringContaining('Sin cosecha'),
    });
  });

  it('una pérdida con fecha posterior a «hasta» no resta nada', async () => {
    const ciclo = await cicloCon(['0.5', '0.5']);
    await perder(ciclo, { monto: '6.00', parcelas: [[1, ciclo.parcelas[1]!.m2]], fecha: '2026-09-25' });

    await cosecharEn(ciclo);
    const [, b] = await filasDe(ciclo, '2026-09-22');
    expect(b).toMatchObject({ perdidaRegistrada: '0.00', costoNeto: '10.00' });
  });
});
