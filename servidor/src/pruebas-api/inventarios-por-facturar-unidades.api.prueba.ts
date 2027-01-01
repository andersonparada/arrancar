/**
 * «Me llegó», ajustes del agrónomo: unidades de la misma magnitud sin conversiones, lo anotado en su unidad y el lote
 * nuevo que se escribe al recibir.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearArticulo } from './soporte/escenario-de-kardex.js';
import { cuerpoDeEntrada, RUTA_POR_FACTURAR } from './soporte/escenario-de-por-facturar.js';
import { prepararRecepciones, type EscenarioDeRecepciones } from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;
let quintal: string;

const propietario = () => e.cuenta.propietario;
const nuevoArticulo = (cambios: Record<string, unknown> = {}) => crearArticulo(propietario(), e.referencias, cambios);

beforeAll(async () => {
  e = await prepararRecepciones(entorno, 'porfacturarunidades');
  const { cuerpo } = await propietario().get('/api/inventarios/unidades');
  quintal = cuerpo.find((u: { nombre: string }) => u.nombre === 'Quintal').id;
});

async function anotarRenglon(renglon: Record<string, unknown>) {
  const cuerpo = { ...cuerpoDeEntrada(e, [{ cantidad: '1' }]), renglones: [renglon] };
  return propietario().post(RUTA_POR_FACTURAR, cuerpo);
}

describe('unidades de la misma magnitud', () => {
  it('ofrece las de la misma magnitud que la base, sin la base', async () => {
    const articulo = await nuevoArticulo();

    const { estado, cuerpo } = await propietario().get(`/api/inventarios/articulos/${articulo}/unidades-equivalentes`);

    const nombres = cuerpo.map((u: { nombre: string }) => u.nombre);
    expect(estado).toBe(200);
    expect(nombres).toContain('Quintal');
    expect(nombres).not.toContain('Libra');
    expect(nombres).not.toContain('Galón');
  });

  it('lo anotado en quintales vuelve como se escribió, con y sin precio', async () => {
    const articulo = await nuevoArticulo();
    const renglon = { articuloId: articulo, cantidad: '20', unidadId: quintal };

    const conPrecio = await anotarRenglon({ ...renglon, precio: { monto: '5600.00' } });
    const sinPrecio = await anotarRenglon({ ...renglon, articuloId: await nuevoArticulo(), precio: null });

    expect(conPrecio.cuerpo.renglones[0]).toMatchObject({ cantidad: '2000.0000', cantidadEscrita: '20.0000' });
    expect(conPrecio.cuerpo.porFacturar[0]).toMatchObject({ unidadEscritaId: quintal });
    expect(sinPrecio.cuerpo.sinPrecio[0]).toMatchObject({
      cantidad: '2000.0000',
      cantidadEscrita: '20.0000',
      unidadEscritaSimbolo: 'qq',
    });
  });
});

describe('lote nuevo', () => {
  it('se crea al anotar y no se duplica al reintentar', async () => {
    const articulo = await nuevoArticulo({ manejaLotes: true, manejaVencimiento: true });
    const cuerpo = {
      ...cuerpoDeEntrada(e, [{ cantidad: '1' }]),
      renglones: [
        {
          articuloId: articulo,
          cantidad: '5',
          loteNuevo: { codigo: 'ET-77', fechaDeVencimiento: '2028-01-31' },
          precio: { monto: '100.00' },
        },
      ],
    };

    const primera = await propietario().post(RUTA_POR_FACTURAR, cuerpo);
    const repetida = await propietario().post(RUTA_POR_FACTURAR, cuerpo);
    const { cuerpo: lotes } = await propietario().get(`/api/inventarios/articulos/${articulo}/lotes`);

    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
    expect(repetida.cuerpo.id).toBe(primera.cuerpo.id);
    expect(lotes).toMatchObject([{ codigo: 'ET-77', fechaDeVencimiento: '2028-01-31' }]);
  });

  it('pide el vencimiento si el artículo lo maneja, y no deja nada a medias', async () => {
    const articulo = await nuevoArticulo({ manejaLotes: true, manejaVencimiento: true });

    const { estado } = await anotarRenglon({
      articuloId: articulo,
      cantidad: '1',
      loteNuevo: { codigo: 'SIN-VENCE' },
      precio: null,
    });
    const { cuerpo: lotes } = await propietario().get(`/api/inventarios/articulos/${articulo}/lotes`);

    expect(estado).toBeGreaterThanOrEqual(400);
    expect(lotes).toEqual([]);
  });
});
