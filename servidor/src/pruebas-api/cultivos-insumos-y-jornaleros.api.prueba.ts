import { beforeAll, describe, expect, it } from 'vitest';
import {
  BASE_DE_CULTIVOS as BASE,
  MODULOS_DE_CULTIVOS,
  auditoriaDe,
  crearArticuloDe,
  crearReferencias,
  listarCatalogo as listar,
  usarEntornoApi,
} from './cultivos.soporte.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let materiaPrimaId: string;
let articuloAjenoId: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Finca',
    usuario: 'propietariofinca',
    modulos: MODULOS_DE_CULTIVOS,
  });
  otraCuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Vecina',
    usuario: 'propietariovecina',
    modulos: MODULOS_DE_CULTIVOS,
  });
  const propias = await crearReferencias(cuenta.propietario);
  const ajenas = await crearReferencias(otraCuenta.propietario);
  materiaPrimaId = await crearArticuloDe(cuenta, propias, { tipoDeInventario: 'materia_prima' });
  articuloAjenoId = await crearArticuloDe(otraCuenta, ajenas, { tipoDeInventario: 'producto_terminado' });
});

describe('datos de insumos por API', () => {
  const ruta = (articuloId: string) => `${BASE}/datos-de-insumos/${articuloId}`;
  const datos = (cambios: Record<string, unknown> = {}) => ({
    ingredienteActivo: 'Glifosato',
    registro: 'MAGA-123',
    diasDeCarencia: 15,
    diasDeReingreso: 1,
    categoriaToxicologica: 'iii',
    dosisPorHectarea: '2.5',
    ...cambios,
  });

  it('se guardan, se listan y corregir la carencia deja rastro', async () => {
    const primera = await cuenta.propietario.put(ruta(materiaPrimaId), datos());
    const corregida = await cuenta.propietario.put(ruta(materiaPrimaId), datos({ diasDeCarencia: 7 }));

    expect(primera.estado).toBe(200);
    expect(corregida.cuerpo).toMatchObject({ diasDeCarencia: 7, articuloId: materiaPrimaId });
    expect((await listar(cuenta, 'datos-de-insumos')).filter((d) => d.articuloId === materiaPrimaId)).toHaveLength(1);
    expect((await auditoriaDe(materiaPrimaId)).map((e) => e.accion)).toEqual(['corregir']);
  });

  it('rechaza una carencia fuera de rango y un artículo que no es de la empresa', async () => {
    expect((await cuenta.propietario.put(ruta(materiaPrimaId), datos({ diasDeCarencia: 400 }))).estado).toBe(400);
    expect((await cuenta.propietario.put(ruta(articuloAjenoId), datos())).estado).toBe(404);
  });

  it('otra cuenta no ve los datos', async () => {
    expect(await listar(otraCuenta, 'datos-de-insumos')).toEqual([]);
  });

  it('lo exportado se puede revisar para importarlo de nuevo', async () => {
    const exportado = await cuenta.propietario.get(`${BASE}/datos-de-insumos/exportar`);

    const revision = await cuenta.propietario.subirImagen('POST', `${BASE}/datos-de-insumos/importar?ensayo=true`, {
      nombreArchivo: 'datos-de-insumos.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: exportado.cuerpo,
    });

    expect(exportado.estado).toBe(200);
    expect(revision.cuerpo).toMatchObject({ guardado: false, filas: expect.any(Number) });
  });

  it('cada acción pide su permiso', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lectora',
      apellidos: 'Insumos',
      permisos: ['cultivos.datos-de-insumos.ver'],
    });

    expect((await lector.get(`${BASE}/datos-de-insumos`)).estado).toBe(200);
    expect((await lector.put(ruta(materiaPrimaId), datos())).estado).toBe(403);
    expect((await lector.get(`${BASE}/datos-de-insumos/exportar`)).estado).toBe(403);
  });
});

describe('jornaleros por API', () => {
  const datos = (cambios: Record<string, unknown> = {}) => ({
    nombre: 'Juan Pérez',
    dpi: null,
    afiliadoIgss: false,
    numeroDeAfiliacion: null,
    activo: true,
    ...cambios,
  });

  it('un jornalero sin afiliación no lleva número de afiliación', async () => {
    const respuesta = await cuenta.propietario.post(`${BASE}/jornaleros`, datos({ numeroDeAfiliacion: '12345' }));

    expect(respuesta.estado).toBe(400);
  });

  it('cambiar la afiliación deja constancia con el antes y el después', async () => {
    const creado = await cuenta.propietario.post(`${BASE}/jornaleros`, datos({ nombre: 'Ana López' }));

    await cuenta.propietario.put(
      `${BASE}/jornaleros/${creado.cuerpo.id}`,
      datos({ nombre: 'Ana López', afiliadoIgss: true, numeroDeAfiliacion: '9876543' }),
    );

    expect(creado.estado).toBe(201);
    expect((await auditoriaDe(creado.cuerpo.id)).map((e) => e.accion)).toEqual(['corregir']);
  });

  it('cambiar solo el nombre no deja constancia, e inactivar sí', async () => {
    const creado = await cuenta.propietario.post(`${BASE}/jornaleros`, datos({ nombre: 'Pedro Gómez' }));
    const ruta = `${BASE}/jornaleros/${creado.cuerpo.id}`;

    await cuenta.propietario.put(ruta, datos({ nombre: 'Pedro Gómez Ruiz' }));
    await cuenta.propietario.put(ruta, datos({ nombre: 'Pedro Gómez Ruiz', activo: false }));

    expect((await auditoriaDe(creado.cuerpo.id)).map((e) => e.accion)).toEqual(['inactivar']);
  });

  it('el DPI no se repite en la empresa, pero varios sin DPI sí', async () => {
    const dpi = '1234567890101';
    const primero = await cuenta.propietario.post(`${BASE}/jornaleros`, datos({ nombre: 'Con DPI uno', dpi }));
    const segundo = await cuenta.propietario.post(`${BASE}/jornaleros`, datos({ nombre: 'Con DPI dos', dpi }));
    const sinDpiUno = await cuenta.propietario.post(`${BASE}/jornaleros`, datos({ nombre: 'Sin DPI uno' }));
    const sinDpiDos = await cuenta.propietario.post(`${BASE}/jornaleros`, datos({ nombre: 'Sin DPI dos' }));

    expect([primero.estado, sinDpiUno.estado, sinDpiDos.estado]).toEqual([201, 201, 201]);
    expect([400, 409]).toContain(segundo.estado);
  });

  it('se liga a un tercero de la cuenta y no a uno de otra', async () => {
    const propio = await crearTerceroDePrueba(cuenta.propietario, 'Contratista propio');
    const ajeno = await crearTerceroDePrueba(otraCuenta.propietario, 'Contratista ajeno');

    const ligado = await cuenta.propietario.post(`${BASE}/jornaleros`, datos({ nombre: 'Ligado', terceroId: propio }));
    const rechazado = await cuenta.propietario.post(`${BASE}/jornaleros`, datos({ nombre: 'Ajeno', terceroId: ajeno }));

    expect(ligado.cuerpo.terceroId).toBe(propio);
    expect(rechazado.estado).toBe(404);
  });

  it('se elimina con rastro y exige su permiso', async () => {
    const creado = await cuenta.propietario.post(`${BASE}/jornaleros`, datos({ nombre: 'Para eliminar' }));
    const ruta = `${BASE}/jornaleros/${creado.cuerpo.id}`;
    const editor = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin eliminar jornaleros',
      apellidos: 'Prueba',
      permisos: ['cultivos.jornaleros.ver', 'cultivos.jornaleros.editar'],
    });

    expect((await editor.delete(ruta)).estado).toBe(403);
    expect((await cuenta.propietario.delete(ruta)).estado).toBe(204);
    expect((await auditoriaDe(creado.cuerpo.id)).map((e) => e.accion)).toEqual(['eliminar']);
  });
});
