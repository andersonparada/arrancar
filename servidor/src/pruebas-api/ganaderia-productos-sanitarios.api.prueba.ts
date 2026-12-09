import { beforeAll, describe, expect, it } from 'vitest';
import { crearReferencias, datosDeArticulo, type ReferenciasDeArticulo } from './inventarios.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/productos-sanitarios';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let referencias: ReferenciasDeArticulo;
let referenciasAjenas: ReferenciasDeArticulo;
let contador = 0;

const datos = (cambios: Record<string, unknown> = {}) => ({
  nombre: `Producto ${++contador}`,
  tipo: 'vacuna',
  principioActivo: 'Virus inactivado',
  diasDeRetiroDeLeche: 0,
  diasDeRetiroDeCarne: 21,
  dosisSugerida: '2.000',
  unidadDeDosis: 'ml',
  articuloId: null,
  activo: true,
  ...cambios,
});

const articuloNuevo = async () => {
  const articulo = await cuenta.propietario.post('/api/inventarios/articulos', datosDeArticulo(referencias));
  expect(articulo.estado).toBe(201);
  return articulo.cuerpo as { id: string; codigo: string; nombre: string };
};

beforeAll(async () => {
  const modulos = ['terceros', 'libro-de-compras', 'inventarios', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Sanidad', usuario: 'propietariosanidad', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajeno', modulos });
  referencias = await crearReferencias(cuenta.propietario);
  referenciasAjenas = await crearReferencias(otraCuenta.propietario);
});

describe('productos sanitarios por API', () => {
  it('se registran, se listan y se cambian', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const id = creado.cuerpo.id;
    const cambiado = await cuenta.propietario.put(`${RUTA}/${id}`, datos({ nombre: 'Producto cambiado' }));

    expect(creado.estado).toBe(201);
    expect(creado.cuerpo).toMatchObject({ dosisSugerida: '2.000', diasDeRetiroDeCarne: 21, articuloNombre: null });
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo).toEqual(cambiado.cuerpo);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toContainEqual(cambiado.cuerpo);
  });

  it('el nombre no se repite aunque cambien mayúsculas o tildes', async () => {
    await cuenta.propietario.post(RUTA, datos({ nombre: 'Ivermectina' }));

    const repetido = await cuenta.propietario.post(RUTA, datos({ nombre: ' IVERMECTINA ' }));

    expect(repetido.estado).toBe(409);
  });

  it('los días de retiro y la dosis tienen sus límites', async () => {
    const respuestas = [
      await cuenta.propietario.post(RUTA, datos({ diasDeRetiroDeLeche: 366 })),
      await cuenta.propietario.post(RUTA, datos({ diasDeRetiroDeCarne: -1 })),
      await cuenta.propietario.post(RUTA, datos({ unidadDeDosis: null })),
      await cuenta.propietario.post(RUTA, datos({ dosisSugerida: '0' })),
      await cuenta.propietario.post(RUTA, datos({ tipo: 'milagro' })),
    ];

    expect(respuestas.map(({ estado }) => estado)).toEqual([400, 400, 400, 400, 400]);
  });

  it('se liga a un artículo de Inventarios y lo muestra por su nombre', async () => {
    const articulo = await articuloNuevo();

    const ligado = await cuenta.propietario.post(RUTA, datos({ articuloId: articulo.id }));

    expect(ligado.estado).toBe(201);
    expect(ligado.cuerpo).toMatchObject({ articuloId: articulo.id, articuloNombre: articulo.nombre });
  });

  it('un artículo se liga a un solo producto', async () => {
    const articulo = await articuloNuevo();
    await cuenta.propietario.post(RUTA, datos({ articuloId: articulo.id }));

    const otroProducto = await cuenta.propietario.post(RUTA, datos({ articuloId: articulo.id }));

    expect(otroProducto.estado).toBe(409);
  });

  it('un artículo de otra cuenta se trata como inexistente', async () => {
    const ajeno = await otraCuenta.propietario.post('/api/inventarios/articulos', datosDeArticulo(referenciasAjenas));

    const respuesta = await cuenta.propietario.post(RUTA, datos({ articuloId: ajeno.cuerpo.id }));

    expect(ajeno.estado).toBe(201);
    expect(respuesta.estado).toBe(404);
  });

  it('se inactivan sin perder sus datos y se eliminan', async () => {
    const cuerpo = datos();
    const creado = await cuenta.propietario.post(RUTA, cuerpo);
    const inactivo = await cuenta.propietario.put(`${RUTA}/${creado.cuerpo.id}`, { ...cuerpo, activo: false });
    const eliminado = await cuenta.propietario.delete(`${RUTA}/${creado.cuerpo.id}`);

    expect(inactivo.cuerpo).toEqual({ ...creado.cuerpo, activo: false });
    expect(eliminado.estado).toBe(204);
  });

  it('otra cuenta no los ve', async () => {
    const ajeno = await otraCuenta.propietario.post(RUTA, datos());

    expect((await cuenta.propietario.get(`${RUTA}/${ajeno.cuerpo.id}`)).estado).toBe(404);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).not.toContainEqual(ajeno.cuerpo);
  });

  it('lo exportado se puede revisar para importarlo de nuevo, con el artículo por su nombre', async () => {
    const articulo = await articuloNuevo();
    await cuenta.propietario.post(RUTA, datos({ articuloId: articulo.id }));
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    const revision = await cuenta.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=true`, {
      nombreArchivo: 'productos.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: exportado.cuerpo,
    });

    expect(exportado.estado).toBe(200);
    expect(revision.cuerpo).toMatchObject({ guardado: false, filas: expect.any(Number) });
  });

  it('cada acción exige su permiso', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Lectura',
      permisos: ['ganaderia.productos-sanitarios.ver'],
    });
    const id = creado.cuerpo.id;

    const estados = [
      (await lector.get(RUTA)).estado,
      (await lector.post(RUTA, datos())).estado,
      (await lector.put(`${RUTA}/${id}`, datos())).estado,
      (await lector.delete(`${RUTA}/${id}`)).estado,
      (await lector.get(`${RUTA}/exportar`)).estado,
    ];

    expect(estados).toEqual([200, 403, 403, 403, 403]);
  });
});
