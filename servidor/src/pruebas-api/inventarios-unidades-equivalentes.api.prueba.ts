/** Un producto que se lleva en libras se puede anotar en quintales sin configurar nada; el de otra cuenta no se ve. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import { crearArticulo, entrada, prepararKardex, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';

const entorno = usarEntornoApi();
const ruta = (articuloId: string) => `/api/inventarios/articulos/${articuloId}/unidades-equivalentes`;
let e: EscenarioDeKardex;
let articulo: string;

beforeAll(async () => {
  e = await prepararKardex(entorno, 'equivalentes');
  articulo = await crearArticulo(e.cuenta.propietario, e.referencias);
});

describe('unidades equivalentes de un artículo', () => {
  it('ofrece las de la misma magnitud, sin la base, y la entrada en quintales suma libras', async () => {
    const { cuerpo } = await e.cuenta.propietario.get(ruta(articulo));
    const nombres = cuerpo.map((u: { nombre: string }) => u.nombre);
    const quintal = cuerpo.find((u: { nombre: string }) => u.nombre === 'Quintal').id;

    const registrada = await entrada(e.cuenta.propietario, {
      bodegaId: e.bodegaId,
      fecha: '2026-01-10',
      renglones: [{ articuloId: articulo, cantidad: '2', unidadId: quintal, costoTotal: '560.00' }],
    });

    expect(nombres).not.toContain('Libra');
    expect(nombres).not.toContain('Galón');
    expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
    expect(registrada.cuerpo.renglones[0]).toMatchObject({ cantidad: '200.0000', costoUnitario: '2.800000' });
  });

  it('la empresa de otra cuenta no ve el artículo', async () => {
    const otra = await darDeAltaCuenta(entorno, {
      nombre: 'Ajena equivalentes',
      usuario: 'propietarioajenoequiv',
      modulos: ['terceros', 'libro-de-compras', 'inventarios'],
    });

    expect((await otra.propietario.get(ruta(articulo))).estado).toBe(404);
  });
});
