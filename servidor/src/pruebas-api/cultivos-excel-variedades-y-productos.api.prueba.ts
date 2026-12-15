import { beforeAll, describe, expect, it } from 'vitest';
import { filasDeExcel, importarExcel, libroConFilas } from './soporte/apertura-por-api.js';
import {
  BASE_DE_CULTIVOS as BASE,
  MODULOS_DE_CULTIVOS,
  auditoriaDe,
  crearArticuloDe,
  crearReferencias,
  listarCatalogo,
  usarEntornoApi,
} from './cultivos.soporte.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let cultivo: { id: string; nombre: string };
let articuloId: string;
let referencias: Awaited<ReturnType<typeof crearReferencias>>;
let nombreDelArticulo: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Finca Excel',
    usuario: 'propietarioexcel',
    modulos: MODULOS_DE_CULTIVOS,
  });
  referencias = await crearReferencias(cuenta.propietario);
  articuloId = await crearArticuloDe(cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const articulo = await cuenta.propietario.get(`/api/inventarios/articulos/${articuloId}`);
  nombreDelArticulo = articulo.cuerpo.nombre;
  const creado = await cuenta.propietario.post(`${BASE}/cultivos`, {
    nombre: 'Cultivo de Excel',
    clase: 'anual',
    activo: true,
  });
  expect(creado.estado).toBe(201);
  cultivo = { id: creado.cuerpo.id, nombre: 'Cultivo de Excel' };
});

describe('Excel de variedades', () => {
  const ruta = `${BASE}/variedades`;

  it('importa variedades por el nombre del cultivo y las exporta con él', async () => {
    const libro = await libroConFilas(cuenta.propietario, ruta, [
      { Cultivo: cultivo.nombre, Nombre: 'Criolla', Activo: 'Sí' },
      { Cultivo: cultivo.nombre, Nombre: 'Mejorada', Activo: 'Sí' },
    ]);

    const ensayo = await importarExcel(cuenta.propietario, ruta, { contenido: libro, ensayo: true });
    const real = await importarExcel(cuenta.propietario, ruta, { contenido: libro, ensayo: false });
    const guardadas = await cuenta.propietario.get(`${BASE}/cultivos/${cultivo.id}/variedades`);
    const exportado = await cuenta.propietario.get(`${ruta}/exportar`);

    expect(ensayo.cuerpo).toMatchObject({ guardado: false });
    expect(real.cuerpo).toMatchObject({ guardado: true });
    expect(guardadas.cuerpo.map((v: { nombre: string }) => v.nombre)).toEqual(['Criolla', 'Mejorada']);
    expect((await filasDeExcel(exportado.cuerpo)).slice(1).map((fila) => fila[0])).toEqual([
      cultivo.nombre,
      cultivo.nombre,
    ]);
  });

  it('un cultivo que no existe se informa por su fila y no guarda nada', async () => {
    const libro = await libroConFilas(cuenta.propietario, ruta, [
      { Cultivo: 'Cultivo inexistente', Nombre: 'Fantasma', Activo: 'Sí' },
    ]);

    const respuesta = await importarExcel(cuenta.propietario, ruta, { contenido: libro, ensayo: false });

    expect(respuesta.cuerpo).toMatchObject({ guardado: false });
    expect(respuesta.cuerpo.errores.length).toBeGreaterThan(0);
  });

  it('exige los permisos de importar y exportar cultivos', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lector',
      apellidos: 'Variedades',
      permisos: ['cultivos.cultivos.ver'],
    });

    expect((await lector.get(`${ruta}/exportar`)).estado).toBe(403);
    expect((await lector.get(`${ruta}/plantilla`)).estado).toBe(403);
  });
});

describe('Excel de productos de los cultivos', () => {
  const ruta = `${BASE}/productos-de-cultivo`;
  const fila = (cambios: Record<string, unknown> = {}) => ({
    Cultivo: cultivo.nombre,
    Artículo: nombreDelArticulo,
    Papel: 'Principal',
    'Precio de referencia': '10',
    'Cuenta en la producción': 'Sí',
    ...cambios,
  });

  it('importa el producto por el nombre del artículo y lo exporta', async () => {
    const libro = await libroConFilas(cuenta.propietario, ruta, [fila()]);

    const real = await importarExcel(cuenta.propietario, ruta, { contenido: libro, ensayo: false });
    const guardados = await cuenta.propietario.get(`${BASE}/cultivos/${cultivo.id}/productos`);
    const exportado = await cuenta.propietario.get(`${ruta}/exportar`);

    expect(real.cuerpo).toMatchObject({ guardado: true });
    expect(guardados.cuerpo).toHaveLength(1);
    expect(guardados.cuerpo[0]).toMatchObject({ articuloId, papel: 'principal' });
    expect((await filasDeExcel(exportado.cuerpo)).slice(1).map((f) => f[1])).toEqual([nombreDelArticulo]);
  });

  it('un artículo que no existe no guarda nada', async () => {
    const libro = await libroConFilas(cuenta.propietario, ruta, [fila({ Artículo: 'Artículo inexistente' })]);

    const respuesta = await importarExcel(cuenta.propietario, ruta, { contenido: libro, ensayo: false });

    expect(respuesta.cuerpo).toMatchObject({ guardado: false });
  });

  it('sumar un producto a un cultivo con productos deja rastro de la corrección', async () => {
    const otro = await crearArticuloDe(cuenta, referencias, {
      tipoDeInventario: 'producto_terminado',
      manejaLotes: true,
    });
    const nombre = (await cuenta.propietario.get(`/api/inventarios/articulos/${otro}`)).cuerpo.nombre;
    const libro = await libroConFilas(cuenta.propietario, ruta, [
      fila({ Artículo: nombre, Papel: 'Coproducto', 'Precio de referencia': '2.5', 'Cuenta en la producción': 'No' }),
    ]);

    const real = await importarExcel(cuenta.propietario, ruta, { contenido: libro, ensayo: false });

    expect(real.cuerpo).toMatchObject({ guardado: true });
    expect((await cuenta.propietario.get(`${BASE}/cultivos/${cultivo.id}/productos`)).cuerpo).toHaveLength(2);
    expect((await auditoriaDe(cultivo.id)).map((e) => e.accion)).toContain('corregir');
    expect((await listarCatalogo(cuenta, 'cultivos')).length).toBeGreaterThan(0);
  });
});
