/**
 * Órdenes de compra, lo que usan las pantallas (C2): opciones del formulario, lo pedido antes, el papel en PDF y el
 * envío, con y sin ver precios.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { prepararRecepciones, type EscenarioDeRecepciones } from './soporte/escenario-de-recepciones.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const RUTA = '/api/compras/ordenes';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;
let sinPrecios: ClienteApi;
let enviadaId: string;
let borradorId: string;

const propietario = () => e.cuenta.propietario;

const cuerpo = () => ({
  proveedorId: e.proveedorId,
  fecha: HOY,
  lineas: [
    {
      tipo: 'bien',
      destinoDelCosto: 'inventario',
      conceptoId: e.conceptoDeInventarioId,
      articuloId: e.articuloId,
      unidadId: e.referencias.unidadBaseId,
      descripcion: 'Concentrado',
      cantidad: '40',
      precioUnitario: '280',
    },
  ],
});

async function crear(): Promise<{ id: string; revision: number }> {
  const respuesta = await propietario().post(RUTA, cuerpo());
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

beforeAll(async () => {
  e = await prepararRecepciones(entorno, 'ordenespantallas', ['compras']);
  sinPrecios = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Peon',
    apellidos: 'Sinprecios',
    permisos: ['ver', 'enviar'].map((accion) => `compras.ordenes.${accion}`),
  });
  const orden = await crear();
  enviadaId = orden.id;
  const enviada = await propietario().post(`${RUTA}/${orden.id}/enviar`, { revision: orden.revision });
  expect(enviada.estado, JSON.stringify(enviada.cuerpo)).toBe(200);
  borradorId = (await crear()).id;
});

describe('lo que la pantalla necesita para pedir', () => {
  it('da proveedores, conceptos y productos con sus unidades, la base primero', async () => {
    const { estado, cuerpo: opciones } = await propietario().get(`${RUTA}/opciones`);

    expect(estado).toBe(200);
    expect(opciones).toMatchObject({ conBodega: true, localidadObligatoria: false, monedas: [] });
    expect(opciones.proveedores.map((p: { id: string }) => p.id)).toContain(e.proveedorId);
    const producto = opciones.productos.find((p: { id: string }) => p.id === e.articuloId);
    expect(producto.unidades[0].id).toBe(e.referencias.unidadBaseId);
    expect(producto.unidades.length).toBeGreaterThan(1);
  });

  it('ofrece lo ya pedido al proveedor, sin precio para quien no los ve', async () => {
    const consulta = `${RUTA}/anteriores?proveedorId=${e.proveedorId}`;

    const conPrecio = (await propietario().get(consulta)).cuerpo;
    const sinPrecio = (await sinPrecios.get(consulta)).cuerpo;

    expect(conPrecio).toMatchObject([{ descripcion: 'Concentrado', precioUnitario: '280.000000' }]);
    expect(sinPrecio[0].precioUnitario).toBeNull();
  });

  it('la lista dice qué se pidió', async () => {
    const { cuerpo: lista } = await propietario().get(RUTA);

    expect(lista[0].productos).toContain('Concentrado');
  });
});

describe('el papel y el envío', () => {
  it('entrega el PDF de lo vigente y del borrador', async () => {
    for (const id of [enviadaId, borradorId]) {
      const respuesta = await propietario().get(`${RUTA}/${id}/pdf`);

      expect(respuesta.estado).toBe(200);
      expect(respuesta.cabeceras['content-type']).toBe('application/pdf');
    }
  });

  it('el mensaje de WhatsApp lleva precios solo para quien los ve', async () => {
    const conPrecio = (await propietario().get(`${RUTA}/${enviadaId}/envio`)).cuerpo;
    const sinPrecio = (await sinPrecios.get(`${RUTA}/${enviadaId}/envio`)).cuerpo;

    expect(conPrecio.texto).toContain('Q280.00 c/u');
    expect(sinPrecio.texto).toContain('Concentrado');
    expect(sinPrecio.texto).not.toContain('Q280');
    expect(sinPrecio.texto).not.toContain('Total');
    expect(conPrecio).toMatchObject({ correoConfigurado: false, destinatarios: [], reemplazaVersion: null });
  });

  it('un borrador no se comparte, y el correo solo va a registros del proveedor', async () => {
    const borrador = await propietario().get(`${RUTA}/${borradorId}/envio`);
    const ajeno = await propietario().post(`${RUTA}/${enviadaId}/correo`, {
      destinatarios: [{ origen: 'contacto', origenId: e.proveedorId }],
    });
    const prohibido = await sinPrecios.post(`${RUTA}/${enviadaId}/correo`, {
      destinatarios: [{ origen: 'tercero', origenId: e.terceroId }],
    });

    expect(borrador.cuerpo.error.codigo).toBe('orden_sin_enviar');
    expect(ajeno.estado).toBe(404);
    expect(prohibido.estado).toBe(403);
  });

  it('el correo entra a la bandeja con la orden y anularla lo cancela', async () => {
    await comoPropietario('update terceros.terceros set correo = $2 where id = $1', [e.terceroId, 'ventas@agro.gt']);
    const enviado = await propietario().post(`${RUTA}/${enviadaId}/correo`, {
      destinatarios: [{ origen: 'tercero', origenId: e.terceroId }],
    });
    const consulta = 'select estado from core.correos_salientes where registro_origen_id = $1';
    const antes = await comoPropietario(consulta, [enviadaId]);

    const { revision } = (await propietario().get(`${RUTA}/${enviadaId}`)).cuerpo;
    await propietario().post(`${RUTA}/${enviadaId}/anular`, { motivo: 'Se pidió dos veces', revision });

    expect(enviado.estado, JSON.stringify(enviado.cuerpo)).toBe(204);
    expect(antes).toMatchObject([{ estado: 'pendiente' }]);
    expect(await comoPropietario(consulta, [enviadaId])).toMatchObject([{ estado: 'cancelado' }]);
  });
});
