/**
 * CU-7h: de qué producto sale la renta de una milpa con un principal para Grano y otro para Silo, y cuándo se avisa que
 * falta anotarla: no depende del orden del catálogo ni de qué producto se cosechó.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cuerpoDeCiclo, RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import {
  armarRentaAlCerrar,
  PORCENTAJE,
  PRECIOS,
  type RentaAlCerrar,
  type Siembra,
} from './soporte/escenario-de-renta-al-cerrar.js';
import { relojDeLaAplicacionEn } from './soporte/reloj.js';

const entorno = usarEntornoApi();
// Sus datos tienen fechas de 2026.
relojDeLaAplicacionEn();
let r: RentaAlCerrar;
let grano = '';
let silo = '';
/** El mismo cultivo guardado en los dos órdenes: primero Grano y primero Silo. */
let milpas: string[] = [];
let conSegunda = '';

beforeAll(async () => {
  r = await armarRentaAlCerrar(entorno, 'rentasilo');
  [grano, silo] = [await r.destino('Grano'), await r.destino('Silo')];
  const deGrano = { codigo: 'MAIZ' as const, destinoId: grano };
  const deSilo = { codigo: 'SILO' as const, destinoId: silo };
  milpas = [
    await r.cultivoCon('Milpa grano primero', [deGrano, deSilo]),
    await r.cultivoCon('Milpa silo primero', [deSilo, deGrano]),
  ];
  conSegunda = await r.cultivoCon('Milpa con segunda', [
    { codigo: 'MAIZ' },
    { codigo: 'FRIJOL', papel: 'coproducto' },
    { codigo: 'TABACO', papel: 'subproducto' },
  ]);
  await r.fijar(PORCENTAJE, 'estimado_mensual_con_ajuste');
});

afterAll(() => r.restablecer());

async function sinDevengar(cicloId: string): Promise<string[]> {
  const costos = await r.propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`);
  expect(costos.estado, JSON.stringify(costos.cuerpo)).toBe(200);
  return (costos.cuerpo.avisos as { codigo: string; mensaje: string }[])
    .filter(({ codigo }) => codigo === 'renta_en_especie_sin_devengar')
    .map(({ mensaje }) => mensaje);
}

const sembrar = (siembra: Partial<Siembra> & Pick<Siembra, 'cultivoId' | 'cosechas'>) =>
  r.sembrar({ pactado: null, ...siembra });

async function ajustesDe(cicloId: string) {
  return (await r.proponer(cicloId)).ajustesDeRenta;
}

describe('silo y grano son productos distintos', () => {
  it('el ciclo de silo avisa y cierra sobre el silo, con su precio, en los dos órdenes del catálogo', async () => {
    for (const cultivoId of milpas) {
      const ciclo = await sembrar({ cultivoId, destinoId: silo, cosechas: [['SILO', '200']] });

      expect(await sinDevengar(ciclo.cicloId)).toHaveLength(1);
      expect(await ajustesDe(ciclo.cicloId)).toMatchObject([
        { articuloId: r.articulo.SILO, cantidad: '40.0000', valorUnitario: expect.stringMatching(/^450/) },
      ]);
    }
    expect(PRECIOS.SILO).toBe('450.00');
  });

  it('el ciclo de grano cierra sobre el grano, con su precio', async () => {
    const ciclo = await sembrar({ cultivoId: milpas[1]!, destinoId: grano, cosechas: [['MAIZ', '100']] });

    expect(await ajustesDe(ciclo.cicloId)).toMatchObject([
      { articuloId: r.articulo.MAIZ, cantidad: '20.0000', valorUnitario: expect.stringMatching(/^175/) },
    ]);
  });

  it('con el artículo del contrato en maíz y un ciclo de silo, avisa y pide confirmar', async () => {
    const ciclo = await sembrar({
      cultivoId: milpas[0]!,
      destinoId: silo,
      cosechas: [['SILO', '200']],
      pactado: 'MAIZ',
    });

    expect(await sinDevengar(ciclo.cicloId)).toHaveLength(1);
    expect(await ajustesDe(ciclo.cicloId)).toMatchObject([
      { articuloId: r.articulo.SILO, articuloDistinto: 'por_confirmar' },
    ]);
  });
});

describe('el aviso de renta sin anotar no elige producto', () => {
  it('sale aunque solo se haya cosechado segunda', async () => {
    const ciclo = await sembrar({ cultivoId: conSegunda, cosechas: [['FRIJOL', '10']] });

    expect(await sinDevengar(ciclo.cicloId)).toHaveLength(1);
  });

  it('no sale con solo subproductos, salvo que sean el artículo del contrato', async () => {
    const ajeno = await sembrar({ cultivoId: conSegunda, cosechas: [['TABACO', '10']] });
    const pactado = await sembrar({ cultivoId: conSegunda, cosechas: [['TABACO', '10']], pactado: 'TABACO' });

    expect(await sinDevengar(ajeno.cicloId)).toEqual([]);
    expect(await sinDevengar(pactado.cicloId)).toHaveLength(1);
  });

  it('no sale para el contrato cuyas parcelas no dieron cosecha', async () => {
    const [a, b] = [await r.parcela(), await r.parcela()];
    const deA = await r.contratar([a], { pactado: null });
    const deB = await r.contratar([b], { pactado: null });
    const cicloId = await r.creado(
      RUTA_DE_CICLOS,
      cuerpoDeCiclo(r.e.siembras, a, {
        codigo: 'SG-DOS',
        cultivoId: conSegunda,
        parcelas: [a, b].map((parcelaId) => ({ parcelaId, cantidad: '0.5', unidad: 'manzana' })),
      }),
    );
    await r.creado('/api/cultivos/cosechas', {
      ...{ cicloId, parcelaId: b, fecha: '2026-06-15', bodegaId: r.bodegaId },
      renglones: [{ articuloId: r.articulo.MAIZ, cantidad: '10', metodoDeMedicion: 'bascula' }],
    });

    const avisos = await sinDevengar(cicloId);

    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toContain(`contrato ${deB.numero}`);
    expect(avisos[0]).not.toContain(`contrato ${deA.numero}:`);
  });
});
