/**
 * CU-7h sobre las divisiones (`diseno-cultivos.md`, «CU-7h: diseño», pruebas del grupo A): un terreno con los lotes P1 y
 * P2 de una manzana, el contrato del terreno al 20 % y, a veces, un contrato propio de P2 al 25 %. El mismo tope al
 * anotar la renta, al cerrar y al anular.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';
import { RUTA_DE_CONTRATOS, cuerpoDeContrato } from './soporte/escenario-de-contratos.js';
import { RUTA_DE_PARCELAS, cuerpoDeMedicion, cuerpoDeParcela } from './soporte/escenario-de-parcelas.js';
import { CONDICIONES_EN_ESPECIE } from './soporte/escenario-de-renta-en-especie.js';
import {
  PORCENTAJE,
  armarRentaAlCerrar,
  mensajesDe,
  type RentaAlCerrar,
} from './soporte/escenario-de-renta-al-cerrar.js';

const entorno = usarEntornoApi();
let r: RentaAlCerrar;
let maizId = '';
let contador = 0;

/** Una parcela de `manzanas` útiles, con uso de cultivo, sola o como división de otra. */
async function parcela(manzanas: string, madreId: string | null = null): Promise<string> {
  const codigo = `PD-${(contador += 1)}`;
  const cambios = { codigo, nombre: codigo, parcelaMadreId: madreId };
  const id = await r.creado(RUTA_DE_PARCELAS, cuerpoDeParcela(r.e.siembras, cambios));
  const medida = cuerpoDeMedicion({ cantidadOriginal: manzanas, cantidadUtil: manzanas });
  await r.creado(`${RUTA_DE_PARCELAS}/${id}/mediciones`, medida);
  await r.creado(`${RUTA_DE_PARCELAS}/${id}/usos`, { uso: 'cultivo_anual', desde: '2026-01-01' });
  return id;
}

async function contrato(parcelaId: string, porCiento: string, fechaDeFin = '2026-12-31') {
  const base = { localidadId: r.e.siembras.localidadId, contraparteId: r.contraparteId, parcelaIds: [parcelaId] };
  const cambios = {
    ...CONDICIONES_EN_ESPECIE,
    ...{ formaDeRenta: 'especie_porcentaje', periodicidad: 'por_cosecha', cantidadPorPeriodo: null },
    ...{ unidadDeEspecie: null, porcentajeDeCosecha: porCiento, fechaDeFin },
  };
  return r.creado(RUTA_DE_CONTRATOS, cuerpoDeContrato(base, cambios));
}

/** El terreno con sus lotes, el contrato del terreno y el ciclo de maíz sembrado en los dos lotes. */
async function escenario({ propioHasta }: { propioHasta: string | null }) {
  const terrenoId = await parcela('2');
  const [p1, p2] = [await parcela('1', terrenoId), await parcela('1', terrenoId)];
  const uno = await contrato(terrenoId, '20');
  const dos = propioHasta ? await contrato(p2, '25', propioHasta) : '';
  const parcelas = [p1, p2].map((parcelaId) => ({ parcelaId, cantidad: '1', unidad: 'manzana' }));
  const cuerpo = cuerpoDeCiclo(r.e.siembras, p1, { codigo: `PDC-${(contador += 1)}`, cultivoId: maizId, parcelas });
  return { p1, p2, uno, dos, cicloId: await r.creado(RUTA_DE_CICLOS, cuerpo) };
}

const cosechar = (cicloId: string, [cantidad, parcelaId, fecha = '2026-06-15']: [string, string | null, string?]) =>
  r.creado('/api/cultivos/cosechas', {
    ...{ cicloId, parcelaId, fecha, bodegaId: r.bodegaId },
    renglones: [{ articuloId: r.articulo.MAIZ, cantidad, metodoDeMedicion: 'bascula' }],
  });

/** El tope justo al anotar: una diezmilésima más se rechaza y el tope se acepta. */
async function exigirTope(datos: { cicloId: string; contratoId: string }, tope: string) {
  const sobrepasa = await r.devengar(datos, 'MAIZ', { cantidad: (Number(tope) + 0.0001).toFixed(4) });
  const justa = await r.devengar(datos, 'MAIZ', { cantidad: tope });

  expect(sobrepasa.cuerpo.error, JSON.stringify(sobrepasa.cuerpo)).toMatchObject({ codigo: 'renta_excede_la_cosecha' });
  expect(justa.estado, JSON.stringify(justa.cuerpo)).toBe(201);
  return justa.cuerpo as { avisos: { mensaje: string; codigo: string }[] };
}

const anular = (cosechaId: string) =>
  r.propietario.post(`/api/cultivos/cosechas/${cosechaId}/anular`, { motivo: 'Prueba' });

/** Lo que el cierre propone de cada contrato, con el ajuste al cerrar. */
async function alCerrar(cicloId: string) {
  const { ajustesDeRenta } = await r.proponer(cicloId);
  return Object.fromEntries(ajustesDeRenta.map((a) => [a.contratoId as string, a.cantidad]));
}

beforeAll(async () => {
  r = await armarRentaAlCerrar(entorno, 'rentaporlotes');
  maizId = await r.cultivoCon('Maíz por lote', [{ codigo: 'MAIZ' }]);
});

afterAll(async () => {
  await r.restablecer();
});

describe('al anotar y al anular, con la renta a la cosecha', () => {
  beforeAll(() => r.fijar(PORCENTAJE, 'a_la_cosecha'));

  it('lo anotado en un lote es del contrato del terreno: 100 dan 20', async () => {
    const { p1, uno, cicloId } = await escenario({ propioHasta: null });
    const cosechaId = await cosechar(cicloId, ['100', p1]);

    await exigirTope({ cicloId, contratoId: uno }, '20');

    expect((await anular(cosechaId)).cuerpo.error).toMatchObject({ codigo: 'cosecha_con_renta_devengada' });
  });

  it('el lote con contrato propio cuenta aparte: 16 y 12.5', async () => {
    const { p1, p2, uno, dos, cicloId } = await escenario({ propioHasta: '2026-12-31' });
    await cosechar(cicloId, ['60', p1]);
    await cosechar(cicloId, ['30', p2]);
    await cosechar(cicloId, ['40', null]);

    await exigirTope({ cicloId, contratoId: uno }, '16');
    await exigirTope({ cicloId, contratoId: dos }, '12.5');
  });

  it('en días mixtos el aviso estima solo los días en que mandaba en un lote y no en el otro', async () => {
    const { uno, cicloId } = await escenario({ propioHasta: '2026-10-31' });
    await cosechar(cicloId, ['40', null, '2026-10-15']);
    await cosechar(cicloId, ['40', null, '2026-11-10']);

    const { avisos } = await exigirTope({ cicloId, contratoId: uno }, '12');

    expect(mensajesDe({ avisos })).toContain('De 40 Libra, 40 no dicen de qué parcela salieron');
    expect(mensajesDe({ avisos })).toContain('0 anotados y 20 estimados');
  });
});

describe('al cerrar, con el estimado y su ajuste', () => {
  beforeAll(() => r.fijar(PORCENTAJE, 'estimado_mensual_con_ajuste'));

  it('los dos contratos con cosecha anotada y sin parcela: 16 y 12.5', async () => {
    const { p1, p2, uno, dos, cicloId } = await escenario({ propioHasta: '2026-12-31' });
    await cosechar(cicloId, ['60', p1]);
    await cosechar(cicloId, ['30', p2]);
    await cosechar(cicloId, ['40', null]);

    expect(await alCerrar(cicloId)).toEqual({ [uno]: '16.0000', [dos]: '12.5000' });
  });

  it('vencido el contrato del lote, lo que sigue es del terreno, sin aviso de reparto', async () => {
    const { p2, uno, cicloId } = await escenario({ propioHasta: '2026-10-31' });
    await cosechar(cicloId, ['30', p2, '2026-11-10']);
    expect(await alCerrar(cicloId)).toEqual({ [uno]: '6.0000' });

    await cosechar(cicloId, ['40', null, '2026-11-10']);
    const { avisos } = await r.proponer(cicloId);

    expect(await alCerrar(cicloId)).toEqual({ [uno]: '14.0000' });
    expect(mensajesDe({ avisos })).not.toContain('estimados');
  });
});
