/**
 * «Me llegó»: aislamiento entre cuentas y bodegas, nada de montos sin `costos.ver`, soporte no anota, sin Libro de
 * compras no se ofrece y con entradas pendientes no se apaga.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { crearReferencias } from './inventarios.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarProveedor } from './soporte/escenario-de-documentos.js';
import { crearArticulo, crearBodega } from './soporte/escenario-de-kardex.js';
import {
  anotar,
  cuerpoDeDevolucion,
  cuerpoDeEntrada,
  PERMISOS_POR_FACTURAR,
  RUTA_POR_FACTURAR,
} from './soporte/escenario-de-por-facturar.js';
import { prepararRecepciones, type EscenarioDeRecepciones } from './soporte/escenario-de-recepciones.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';
import { crearImagenPng, imagenMultipart } from './soporte/imagenes.js';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;
let otra: EscenarioDeRecepciones;
let bodeguero: ClienteApi;
let otraBodega: string;
let ajena: Record<string, any>;
let visible: Record<string, any>;

const subir = (cliente: ClienteApi, id: string, foto: ReturnType<typeof imagenMultipart>) =>
  cliente.enviarCrudo(`${RUTA_POR_FACTURAR}/${id}/foto`, foto.cuerpo, foto.tipoContenido);

beforeAll(async () => {
  e = await prepararRecepciones(entorno, 'porfacturarseg');
  otra = await prepararRecepciones(entorno, 'porfacturarotra');
  const { propietario } = e.cuenta;
  otraBodega = await crearBodega(propietario);
  bodeguero = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Bodeguero',
    apellidos: 'Campo',
    permisos: [...PERMISOS_POR_FACTURAR, 'inventarios.bodegas.ver'],
  });
  const id = (await bodeguero.get('/api/sesion')).cuerpo.usuario.id as string;
  const acceso = await propietario.put(`/api/inventarios/bodegas/accesos/${id}`, { bodegaIds: [e.bodegaId] });
  expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBe(200);
  visible = await anotar(e, [{ cantidad: '2', monto: '224.00' }]);
  ajena = await anotar(e, [{ cantidad: '1', monto: '112.00' }], { bodegaId: otraBodega });
});

describe('quién ve qué', () => {
  it('sin costos.ver anota cantidades, no escribe precios y no recibe ningún monto', async () => {
    const conPrecio = await bodeguero.post(RUTA_POR_FACTURAR, cuerpoDeEntrada(e, [{ cantidad: '1', monto: '1.00' }]));
    const sinPrecio = await bodeguero.post(RUTA_POR_FACTURAR, cuerpoDeEntrada(e, [{ cantidad: '1' }]));
    const lista = await bodeguero.get(RUTA_POR_FACTURAR);
    const completar = await bodeguero.put(`${RUTA_POR_FACTURAR}/${visible.id}/precio`, { precios: [] });

    expect([conPrecio.estado, sinPrecio.estado, completar.estado]).toEqual([403, 201, 403]);
    expect(sinPrecio.cuerpo).toMatchObject({ costoTotal: null, ivaEstimado: null });
    expect(JSON.stringify(lista.cuerpo)).not.toMatch(/\d+\.\d{2}"/);
  });

  it('cada quien ve solo sus bodegas, y otra cuenta no ve ni usa nada', async () => {
    const ids = (await bodeguero.get(RUTA_POR_FACTURAR)).cuerpo.map((x: { id: string }) => x.id);
    const deOtraBodega = await bodeguero.get(`${RUTA_POR_FACTURAR}/${ajena.id}`);
    const enOtraBodega = await bodeguero.post(
      RUTA_POR_FACTURAR,
      cuerpoDeEntrada(e, [{ cantidad: '1' }], { bodegaId: otraBodega }),
    );
    const extranjero = await otra.cuenta.propietario.get(`${RUTA_POR_FACTURAR}/${visible.id}`);
    const devolverAjena = await otra.cuenta.propietario.post(
      `${RUTA_POR_FACTURAR}/${visible.id}/devoluciones`,
      cuerpoDeDevolucion(visible.porFacturar[0].movimientoId, '1'),
    );
    const { proveedorId } = await registrarProveedor(otra.cuenta, 'Proveedor de otra cuenta');
    const conProveedorAjeno = await e.cuenta.propietario.post(
      RUTA_POR_FACTURAR,
      cuerpoDeEntrada(e, [{ cantidad: '1' }], { proveedorId }),
    );

    expect(ids).toContain(visible.id);
    expect(ids).not.toContain(ajena.id);
    expect([deOtraBodega.estado, extranjero.estado, devolverAjena.estado, conProveedorAjeno.estado]).toEqual([
      404, 404, 404, 404,
    ]);
    expect(enOtraBodega.estado).toBeGreaterThanOrEqual(400);
    expect(enOtraBodega.estado).toBeLessThan(500);
  });

  it('la foto la ven quienes ven costos y quien la subió', async () => {
    await subir(e.cuenta.propietario, visible.id, imagenMultipart(await crearImagenPng()));
    const delDueno = await bodeguero.get(`${RUTA_POR_FACTURAR}/${visible.id}/foto`);
    const suya = (await bodeguero.post(RUTA_POR_FACTURAR, cuerpoDeEntrada(e, [{ cantidad: '1' }]))).cuerpo;
    await subir(bodeguero, suya.id, imagenMultipart(await crearImagenPng(70, 70)));

    expect(delDueno.estado).toBe(403);
    expect((await bodeguero.get(`${RUTA_POR_FACTURAR}/${suya.id}/foto`)).estado).toBe(200);
  });

  it('soporte consulta pero no anota', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });

    const consulta = await entorno.soporte.get(RUTA_POR_FACTURAR);
    const intento = await entorno.soporte.post(RUTA_POR_FACTURAR, cuerpoDeEntrada(e, [{ cantidad: '1' }]));

    expect(consulta.estado).toBe(200);
    expect(intento.cuerpo.error.codigo).toBe('superacceso_no_opera');
  });
});

describe('módulos', () => {
  it('a quien no tiene Libro de compras no se le ofrece anotar y su bodega sigue igual', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'porfacturarsinlibro',
      usuario: 'porfacturarsinlibro',
      modulos: ['terceros', 'inventarios'],
    });
    const { propietario } = cuenta;
    const referencias = await crearReferencias(propietario);
    const bodegaId = await crearBodega(propietario);
    const permisos = (await propietario.get('/api/sesion')).cuerpo.permisos as string[];
    const intento = await propietario.post(RUTA_POR_FACTURAR, {
      ...cuerpoDeEntrada(e, [{ articuloId: await crearArticulo(propietario, referencias), cantidad: '1' }]),
      bodegaId,
    });

    expect(permisos).not.toContain('inventarios.entradas-por-facturar.crear');
    expect(intento.estado).toBe(403);
    expect((await propietario.get(RUTA_POR_FACTURAR)).cuerpo).toEqual([]);
  });

  it('con entradas esperando su factura no se apaga el Libro de compras', async () => {
    const ruta = `/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/libro-de-compras`;
    const respuesta = await entorno.soporte.delete(ruta);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeGreaterThanOrEqual(400);
    expect(respuesta.cuerpo.error.mensaje).toContain('esperando su factura');
  });
});
