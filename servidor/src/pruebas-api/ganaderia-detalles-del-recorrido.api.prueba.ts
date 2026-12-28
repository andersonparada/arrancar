import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeLotesPorCabezas, LOTES } from './soporte/escenario-de-lotes-por-cabezas.js';

const ESPECIES = '/api/configuracion/ganaderia.especies.habilitadas';
const RAZAS = '/api/ganaderia/razas';
const CATALOGOS = '/api/ganaderia/catalogos';
const COMPRAS = '/api/ganaderia/compras';
const VENTAS = '/api/ganaderia/ventas';

const entorno = usarEntornoApi();
const e = new EscenarioDeLotesPorCabezas(entorno);

beforeAll(async () => {
  await e.preparar('Recorrido', 'duenorecorrido');
  e.publicarPermisos();
});

const habilitar = async (...especies: string[]) => {
  const puesto = await entorno.soporte.put(ESPECIES, { nivel: 'empresa', valor: ['bovino', 'ovino', ...especies] });
  expect(puesto.estado).toBeLessThan(300);
};

type Raza = { id: string; especie: string };
const razasDeCerdo = async (ruta: string): Promise<Raza[]> => {
  const { cuerpo } = await e.propietario.get(ruta);
  return ((ruta === CATALOGOS ? cuerpo.razas : cuerpo) as Raza[]).filter((raza) => raza.especie === 'porcino');
};

describe('las razas de una especie recién habilitada', () => {
  it('están al registrar el primer animal sin haber entrado en Razas, y las borradas no vuelven', async () => {
    expect((await e.propietario.get(CATALOGOS)).estado).toBe(200);
    await habilitar('porcino');

    const alRegistrar = await razasDeCerdo(CATALOGOS);
    const enLaLista = await razasDeCerdo(RAZAS);
    for (const { id } of enLaLista) await e.propietario.delete(`${RAZAS}/${id}`);

    expect(alRegistrar).toHaveLength(7);
    expect(enLaLista).toHaveLength(7);
    expect(await razasDeCerdo(CATALOGOS)).toEqual([]);
    expect(await razasDeCerdo(RAZAS)).toEqual([]);
  });
});

describe('«Nacieron» solo en categorías de cría', () => {
  it('el servidor rechaza ovejas adultas como nacidas y admite los corderos', async () => {
    const lote = await e.lote();

    const adultas = await e.entrada(lote, { tipo: 'nacimiento', categoria: 'oveja', cabezas: 30 });
    const crias = await e.entrada(lote, { tipo: 'nacimiento', categoria: 'cordero', cabezas: 4 });

    expect(adultas.estado).toBe(400);
    expect(adultas.cuerpo.error.mensaje).toContain('inventario inicial');
    expect(crias.estado, JSON.stringify(crias.cuerpo)).toBe(201);
  });
});

const POLLO = 'pollo_de_engorde';

describe('un lote de pollo que empezó en el período', () => {
  it('da el 4.13 % en el reporte y en su ficha, y sus listas y su libro dicen qué pasó', async () => {
    await habilitar('ave');
    const loteId = await e.lote({ especie: 'ave' });
    const comun = { claveDeCaptura: randomUUID(), fecha: '2026-02-01' };
    const compra = await e.propietario.post(COMPRAS, {
      ...comun,
      localidadId: e.finca,
      proveedor: 'Incubadora',
      lineasDeLote: [{ loteId, categoria: POLLO, cabezas: 5088, pesoTotalKg: null }],
    });
    const baja = await e.propietario.post('/api/ganaderia/bajas', {
      ...{ claveDeCaptura: randomUUID(), loteId, categoria: POLLO, cabezas: 210, fecha: '2026-03-01' },
      ...{ tipo: 'muerte', causa: 'enfermedad' },
    });
    const venta = await e.propietario.post(VENTAS, {
      claveDeCaptura: randomUUID(),
      fecha: '2026-03-15',
      cliente: 'Pollería',
      lineasDeLote: [{ loteId, categoria: POLLO, cabezas: 4860 }],
    });
    expect([compra.estado, baja.estado, venta.estado], JSON.stringify(baja.cuerpo)).toEqual([201, 201, 201]);

    const reporte = await e.propietario.get('/api/ganaderia/reportes/mortalidad?desde=2026-01-01&hasta=2026-06-30');
    const libro = (await e.propietario.get(`${LOTES}/${loteId}/movimientos`)).cuerpo;

    const fila = reporte.cuerpo.grupos[0].filas.find((f: { especie: string }) => f.especie === 'ave');
    expect(fila).toMatchObject({ muertes: 210, cabezasQueEstuvieron: 5088, porcentaje: 4.13 });
    expect(libro.mortalidad.porcentaje).toBe(4.13);
    expect(libro.movimientos).toContainEqual(
      expect.objectContaining({ tipo: 'baja', baja: { tipo: 'muerte', causa: 'enfermedad' } }),
    );
    expect((await e.propietario.get(COMPRAS)).cuerpo[0]).toMatchObject({ porLotes: true });
    expect((await e.propietario.get(VENTAS)).cuerpo[0]).toMatchObject({ porLotes: true });
  });
});
