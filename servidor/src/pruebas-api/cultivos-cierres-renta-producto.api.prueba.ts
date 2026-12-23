/**
 * CU-5de, P-3: al cerrar un ciclo sin rentas devengadas, el porcentaje sale del artículo del contrato si se cosechó;
 * si se cosechó otro, no se devenga sin confirmar. Con `a_la_cosecha` solo se avisa, con contrato, producto y unidad.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  armarRentaAlCerrar,
  DISTINTO,
  mensajesDe,
  PORCENTAJE,
  type RentaAlCerrar,
  type Siembra,
} from './soporte/escenario-de-renta-al-cerrar.js';

const entorno = usarEntornoApi();
let r: RentaAlCerrar;
/** Milpa con un destino por principal; milpa de maíz y silo sin destino; y tabaco. */
let milpa = '';
let revuelta = '';
let tabaco = '';
let grano = '';
let ensilado = '';

beforeAll(async () => {
  r = await armarRentaAlCerrar(entorno, 'rentaproducto');
  [grano, ensilado] = [await r.destino('Grano'), await r.destino('Silo')];
  milpa = await r.cultivoCon('Milpa por destino', [
    { codigo: 'MAIZ', destinoId: grano },
    { codigo: 'SILO', destinoId: ensilado },
    { codigo: 'FRIJOL', papel: 'coproducto' },
  ]);
  revuelta = await r.cultivoCon('Milpa revuelta', [{ codigo: 'MAIZ' }, { codigo: 'SILO', papel: 'coproducto' }]);
  tabaco = await r.cultivoCon('Tabaco de prueba', [{ codigo: 'TABACO' }]);
});

afterAll(() => r.restablecer());

const sembrar = (siembra: Siembra) => r.sembrar(siembra);
const proponer = (cicloId: string) => r.proponer(cicloId);
const cerrar = (cicloId: string, ajustes?: Record<string, unknown>[]) => r.cerrar(cicloId, ajustes);
const fijar = (clave: string, valor: string) => r.fijar(clave, valor);
const delArticulo: RentaAlCerrar['delArticulo'] = (codigo, cantidad, extra) => r.delArticulo(codigo, cantidad, extra);
const enGrano = () => ({ cultivoId: milpa, destinoId: grano });
const enSilo = () => ({ cultivoId: milpa, destinoId: ensilado });

describe('con estimado mensual, el cierre devenga del producto que corresponde', () => {
  beforeAll(() => fijar(PORCENTAJE, 'estimado_mensual_con_ajuste'));

  it('del artículo del contrato si se cosechó', async () => {
    const maiz = await sembrar({ ...enGrano(), cosechas: [['MAIZ', '50']], pactado: 'MAIZ' });
    const frijol = await sembrar({
      ...enGrano(),
      cosechas: [
        ['MAIZ', '50'],
        ['FRIJOL', '10'],
      ],
      pactado: 'FRIJOL',
    });

    const cierre = await cerrar(maiz.cicloId);

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre.ajustesDeRenta).toMatchObject([delArticulo('MAIZ', '10.0000', { monto: '1750.00' })]);
    expect((await proponer(frijol.cicloId)).ajustesDeRenta).toMatchObject([delArticulo('FRIJOL', '2.0000')]);
  });

  it('sin artículo, del principal del destino, y se dice cuál', async () => {
    const silo = await sembrar({ ...enSilo(), cosechas: [['SILO', '30']], pactado: null });

    const cierre = await cerrar(silo.cicloId);

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre.ajustesDeRenta).toMatchObject([delArticulo('SILO', '6.0000', { monto: '2700.00' })]);
    expect(mensajesDe(cierre.cuerpo)).toContain(
      `Julio Pérez, S. A., contrato ${silo.numero}: no tiene artículo (dice «maíz»). La renta se calculó sobre SILO.`,
    );
  });

  it('otro producto no se devenga sin confirmar: la propuesta lo dice y el cierre se rechaza', async () => {
    const { cicloId, contratoId, numero } = await sembrar({
      ...enSilo(),
      cosechas: [['SILO', '30']],
      pactado: 'MAIZ',
    });

    const propuesta = await proponer(cicloId);
    const rechazado = await cerrar(cicloId);

    expect(propuesta.ajustesDeRenta).toMatchObject([
      delArticulo('SILO', '6.0000', { articuloDistinto: 'por_confirmar' }),
    ]);
    expect(rechazado.estado).toBe(422);
    expect(rechazado.cuerpo.error).toMatchObject({
      codigo: 'articulo_de_renta_por_confirmar',
      detalles: { contratos: [{ contratoId, numero }] },
    });
    expect(rechazado.cuerpo.error.mensaje).toContain('paga MAIZ y este ciclo no lo cosechó. El 20 % de SILO son 6');

    const confirmado = await cerrar(cicloId, [{ contratoId, confirmarArticuloDistinto: true }]);

    expect(confirmado.estado, JSON.stringify(confirmado.cuerpo)).toBe(200);
    expect(confirmado.cuerpo.cierre.ajustesDeRenta).toMatchObject([delArticulo('SILO', '6.0000')]);
    expect(mensajesDe(confirmado.cuerpo)).toContain('se anotan 6');
  });

  it('a cero con su motivo cierra; con `bloquear` es lo único que se puede', async () => {
    const aCero = await sembrar({ ...enSilo(), cosechas: [['SILO', '30']], pactado: 'MAIZ' });
    const bloqueado = await sembrar({ ...enSilo(), cosechas: [['SILO', '30']], pactado: 'MAIZ' });
    const sinDevengar = { cantidad: '0', motivo: 'Este año no paga' };

    const cerrado = await cerrar(aCero.cicloId, [{ contratoId: aCero.contratoId, ...sinDevengar }]);
    await fijar(DISTINTO, 'bloquear');
    const confirmando = await cerrar(bloqueado.cicloId, [
      { contratoId: bloqueado.contratoId, confirmarArticuloDistinto: true },
    ]);
    const propuesta = await proponer(bloqueado.cicloId);
    const enCero = await cerrar(bloqueado.cicloId, [{ contratoId: bloqueado.contratoId, ...sinDevengar }]);
    await fijar(DISTINTO, 'avisar');

    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);
    expect(confirmando.cuerpo.error?.codigo).toBe('articulo_de_renta_distinto');
    expect(confirmando.cuerpo.error?.mensaje).toContain('la empresa no permite otro producto');
    expect(propuesta.ajustesDeRenta).toMatchObject([{ articuloDistinto: 'bloqueado' }]);
    expect(enCero.estado, JSON.stringify(enCero.cuerpo)).toBe(200);
  });

  it('el tabaco que nadie pactó y la milpa cortada entera para silo se proponen por confirmar', async () => {
    const hoja = await sembrar({ cultivoId: tabaco, cosechas: [['TABACO', '10']], pactado: 'MAIZ' });
    const cortada = await sembrar({ cultivoId: revuelta, cosechas: [['SILO', '30']], pactado: 'MAIZ' });

    for (const [ciclo, codigo, cantidad] of [
      [hoja, 'TABACO', '2.0000'],
      [cortada, 'SILO', '6.0000'],
    ] as const) {
      const { ajustesDeRenta } = await proponer(ciclo.cicloId);
      expect(ajustesDeRenta).toMatchObject([delArticulo(codigo, cantidad, { articuloDistinto: 'por_confirmar' })]);
      expect((await cerrar(ciclo.cicloId)).cuerpo.error?.codigo).toBe('articulo_de_renta_por_confirmar');
    }
  });
});

describe('con renta a la cosecha, el cierre solo avisa', () => {
  beforeAll(() => fijar(PORCENTAJE, 'a_la_cosecha'));

  it('lo que falta se dice con contrato, producto y unidad, y no se devenga', async () => {
    const maiz = await sembrar({ ...enGrano(), cosechas: [['MAIZ', '50']], pactado: 'MAIZ' });
    const silo = await sembrar({ ...enSilo(), cosechas: [['SILO', '30']], pactado: 'MAIZ' });

    const propuesta = await proponer(maiz.cicloId);
    const otro = await cerrar(silo.cicloId);

    expect(propuesta.ajustesDeRenta).toEqual([]);
    expect(mensajesDe(propuesta)).toContain(
      `Julio Pérez, S. A., contrato ${maiz.numero}: faltan 10 Libra de MAIZ (20 % de 50). Revise si falta anotar esta renta.`,
    );
    expect(otro.estado, JSON.stringify(otro.cuerpo)).toBe(200);
    expect(mensajesDe(otro.cuerpo)).toContain(
      'paga MAIZ y este ciclo no lo cosechó. El 20 % de SILO son 6 Libra: revise si falta anotar esta renta.',
    );
  });

  it('la vida del ciclo llega a la última cosecha de cualquier producto', async () => {
    const cosechas: Siembra['cosechas'] = [
      ['MAIZ', '50'],
      ['FRIJOL', '10', '2026-08-15'],
    ];
    const despuesDelMaiz = await sembrar({ ...enGrano(), cosechas, pactado: 'FRIJOL', desde: '2026-07-01' });
    const despuesDeTodo = await sembrar({ ...enGrano(), cosechas, pactado: 'FRIJOL', desde: '2026-09-01' });

    expect(mensajesDe(await proponer(despuesDelMaiz.cicloId))).toContain('faltan 2 Libra de FRIJOL');
    expect(mensajesDe(await proponer(despuesDeTodo.cicloId))).not.toContain('contrato');
  });
});
