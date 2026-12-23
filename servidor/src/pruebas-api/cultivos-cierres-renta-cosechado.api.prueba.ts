/**
 * CU-5de, segunda revisión: la renta al cerrar sale de las cosechas vigentes del ciclo y no del catálogo de hoy, y su
 * precio de catálogo es el del destino del ciclo.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import {
  armarRentaAlCerrar,
  mensajesDe,
  PORCENTAJE,
  type ProductoDePrueba,
  type RentaAlCerrar,
} from './soporte/escenario-de-renta-al-cerrar.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let r: RentaAlCerrar;
let grano = '';
let semilla = '';
let cultivos = 0;

const cultivo = (productos: ProductoDePrueba[]) => r.cultivoCon(`Cultivo de cosechado ${(cultivos += 1)}`, productos);
const maizYFrijol = (): ProductoDePrueba[] => [{ codigo: 'MAIZ' }, { codigo: 'FRIJOL', papel: 'coproducto' }];
const AMBAS: [['MAIZ', string], ['FRIJOL', string]] = [
  ['MAIZ', '50'],
  ['FRIJOL', '10'],
];

beforeAll(async () => {
  r = await armarRentaAlCerrar(entorno, 'rentacosechado');
  [grano, semilla] = [await r.destino('Grano'), await r.destino('Semilla')];
  await r.fijar(PORCENTAJE, 'estimado_mensual_con_ajuste');
});

afterAll(() => r.restablecer());

/** Un ciclo de Grano cosechado, con el maíz a esos dos precios y las filas guardadas en ese orden. */
async function conPrecios(filas: { destinoId: string; precio: string | null; papel?: string }[]) {
  const productos = filas.map((fila) => ({ codigo: 'MAIZ' as const, ...fila }));
  const cultivoId = await cultivo(productos);
  const siembra = await r.sembrar({ cultivoId, destinoId: grano, cosechas: [], pactado: 'MAIZ' });
  await r.cosechar(siembra.cicloId, 'MAIZ', ['50']);
  return siembra;
}

describe('el precio de catálogo de la renta', () => {
  it('es el del destino del ciclo, en cualquier orden de las filas', async () => {
    const deGrano = () => ({ destinoId: grano, precio: '175.00' });
    const deSemilla = () => ({ destinoId: semilla, precio: '120.00' });

    for (const filas of [
      [deGrano(), deSemilla()],
      [deSemilla(), deGrano()],
    ]) {
      const { cicloId } = await conPrecios(filas);
      // Las cosechas copian el precio del destino; se borra para que la renta solo pueda salir del catálogo de hoy.
      await comoPropietario(
        `update cultivos.renglones_de_cosecha set precio_de_referencia = null
          where cosecha_id in (select id from cultivos.cosechas where ciclo_id = $1)`,
        [cicloId],
      );
      const cierre = await r.cerrar(cicloId);

      expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
      expect(cierre.cuerpo.cierre.ajustesDeRenta).toMatchObject([
        r.delArticulo('MAIZ', '10.0000', { monto: '1750.00' }),
      ]);
    }
  });

  it('sin precio en la fila que toca, o con el artículo solo en otro destino, se pide', async () => {
    const sinPrecio = await conPrecios([
      { destinoId: grano, precio: null },
      { destinoId: semilla, precio: '120.00' },
    ]);
    const cultivoId = await cultivo([{ codigo: 'MAIZ', destinoId: grano }]);
    const soloAjeno = await r.sembrar({ cultivoId, destinoId: grano, cosechas: [['MAIZ', '50']], pactado: 'MAIZ' });
    // Se cosechó y después el catálogo quedó solo con la fila de otro destino.
    await r.guardarProductos(cultivoId, [{ codigo: 'MAIZ', destinoId: semilla, precio: '120.00' }]);
    // La cosecha copió el precio de su día; sin él, solo queda el catálogo.
    await comoPropietario(
      `update cultivos.renglones_de_cosecha set precio_de_referencia = null
        where cosecha_id in (select id from cultivos.cosechas where ciclo_id = $1)`,
      [soloAjeno.cicloId],
    );

    for (const { cicloId } of [sinPrecio, soloAjeno])
      expect((await r.cerrar(cicloId)).cuerpo.error?.codigo).toBe('renta_sin_valor_para_ajustar');
  });
});

/** Quitado del catálogo ya no hay precio de referencia: quien cierra anota el valor. */
const anotado = (contratoId: string) => [{ contratoId, valorUnitario: '175' }];

describe('un producto ya cosechado que se quita del catálogo', () => {
  it('el pactado sigue siendo el pactado aunque se cosechara también otro', async () => {
    const cultivoId = await cultivo(maizYFrijol());
    const { cicloId, contratoId } = await r.sembrar({ cultivoId, cosechas: AMBAS, pactado: 'MAIZ' });
    await r.guardarProductos(cultivoId, [{ codigo: 'FRIJOL' }]);

    const propuesta = await r.proponer(cicloId, anotado(contratoId));

    expect(propuesta.ajustesDeRenta).toMatchObject([r.delArticulo('MAIZ', '10.0000', { articuloDistinto: null })]);
  });

  it('sin artículo en el contrato manda el que se cosechó como principal, no el principal de hoy', async () => {
    const cultivoId = await cultivo(maizYFrijol());
    const { cicloId, contratoId } = await r.sembrar({ cultivoId, cosechas: AMBAS, pactado: null });
    await r.guardarProductos(cultivoId, [{ codigo: 'FRIJOL' }]);

    const propuesta = await r.proponer(cicloId, anotado(contratoId));

    expect(propuesta.ajustesDeRenta).toMatchObject([r.delArticulo('MAIZ', '10.0000')]);
  });

  it('su última cosecha sigue contando en la vida del ciclo', async () => {
    const cultivoId = await cultivo(maizYFrijol());
    const cosechas: [['MAIZ', string], ['FRIJOL', string, string]] = [
      ['MAIZ', '50'],
      ['FRIJOL', '10', '2026-08-15'],
    ];
    const { cicloId, contratoId } = await r.sembrar({ cultivoId, cosechas, pactado: 'FRIJOL', desde: '2026-07-01' });
    await r.guardarProductos(cultivoId, [{ codigo: 'MAIZ' }]);

    const propuesta = await r.proponer(cicloId, anotado(contratoId));

    expect(propuesta.ajustesDeRenta).toMatchObject([r.delArticulo('FRIJOL', '2.0000')]);
  });

  it('su renta ya devengada no dice que no se cosechó', async () => {
    const cultivoId = await cultivo(maizYFrijol());
    const siembra = await r.sembrar({ cultivoId, cosechas: AMBAS, pactado: 'MAIZ' });
    const devengo = await r.devengar(siembra, 'MAIZ');
    expect(devengo.estado, JSON.stringify(devengo.cuerpo)).toBe(201);
    await r.guardarProductos(cultivoId, [{ codigo: 'FRIJOL' }]);

    const propuesta = await r.proponer(siembra.cicloId);

    expect(propuesta.ajustesDeRenta).toMatchObject([r.delArticulo('MAIZ', '9.0000')]);
    expect(mensajesDe(propuesta)).not.toContain('quite esa renta');
  });
});

describe('avisar al quitar un producto del catálogo', () => {
  const conCosechas = async (cultivoId: string) => {
    const respuesta = await r.propietario.get(`/api/cultivos/cultivos/${cultivoId}/productos`);
    const productos = respuesta.cuerpo as { articuloNombre: string; conCosechasAbiertas: boolean }[];
    return Object.fromEntries(productos.map((uno) => [uno.articuloNombre, uno.conCosechasAbiertas]));
  };

  it('marca solo el producto cosechado en un ciclo sin cerrar', async () => {
    const cultivoId = await cultivo(maizYFrijol());
    expect(await conCosechas(cultivoId)).toEqual({ MAIZ: false, FRIJOL: false });

    const { cicloId } = await r.sembrar({ cultivoId, cosechas: [['MAIZ', '50']], pactado: 'MAIZ' });
    expect(await conCosechas(cultivoId)).toEqual({ MAIZ: true, FRIJOL: false });

    const cierre = await r.cerrar(cicloId);
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(await conCosechas(cultivoId)).toEqual({ MAIZ: false, FRIJOL: false });
  });
});

/** Quien cierra ve la localidad, pero solo una bodega que no es la de la cosecha. */
async function sinLaBodegaDeLaCosecha(): Promise<ClienteApi> {
  const { cuenta, localidadId } = r.e.siembras;
  const usuario = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Alcance Cosechado',
    apellidos: 'Sin Bodega',
    permisos: ['cultivos.ciclos.cerrar', 'cultivos.ciclos.ver', 'cultivos.costos.ver', 'parcelas.parcelas.ver'],
  });
  const usuarioId = (await usuario.get('/api/sesion')).cuerpo.usuario.id as string;
  const otra = await crearBodega(r.propietario);
  const localidades = await r.propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, {
    localidadIds: [localidadId],
  });
  const bodegas = await r.propietario.put(`/api/inventarios/bodegas/accesos/${usuarioId}`, { bodegaIds: [otra] });
  expect([localidades.estado, bodegas.estado]).toEqual([200, 200]);
  return usuario;
}

describe('qué cosechas cuentan', () => {
  it('las de cualquier valuación, las recibidas tras el cierre y las de bodegas que no se ven', async () => {
    const cultivoId = await cultivo([{ codigo: 'MAIZ' }]);
    const cosechas: ['MAIZ', string][] = [
      ['MAIZ', '10'],
      ['MAIZ', '10'],
      ['MAIZ', '10'],
      ['MAIZ', '20'],
    ];
    const { cicloId, cosechaIds } = await r.sembrar({ cultivoId, cosechas, pactado: 'MAIZ' });
    const marcar = (cambio: string, id: string | undefined) =>
      comoPropietario(`update cultivos.cosechas set ${cambio} where id = $1`, [id]);
    await marcar("valuacion = 'valor_de_referencia'", cosechaIds[0]);
    await marcar("valuacion = 'otros_ingresos'", cosechaIds[1]);
    await marcar('recibida_tras_cierre = true', cosechaIds[2]);
    const api = await sinLaBodegaDeLaCosecha();

    const propuesta = await api.post(`${RUTA_DE_CICLOS}/${cicloId}/cierre/propuesta`, {});

    expect(propuesta.estado, JSON.stringify(propuesta.cuerpo)).toBe(200);
    expect(propuesta.cuerpo.ajustesDeRenta).toMatchObject([r.delArticulo('MAIZ', '10.0000')]);
  });
});
