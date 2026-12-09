import { randomUUID } from 'node:crypto';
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
import type { ReferenciasDeArticulo } from './inventarios.soporte.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let terminadoId: string;
let materiaPrimaId: string;
let articuloAjenoId: string;
let cultivoId: string;

const producto = (articuloId: string, cambios: Record<string, unknown> = {}) => ({
  articuloId,
  destinoId: null,
  papel: 'principal',
  precioDeReferencia: null,
  costosDeVentaEstimados: null,
  cuentaEnProduccion: true,
  mermaNormalPct: null,
  ...cambios,
});

async function articuloNuevo(usuario: CuentaDePrueba, cambios: Record<string, unknown>) {
  return crearArticuloDe(usuario, usuario === cuenta ? referencias : referenciasAjenas, cambios);
}

let referencias: ReferenciasDeArticulo;
let referenciasAjenas: ReferenciasDeArticulo;

beforeAll(async () => {
  const modulos = MODULOS_DE_CULTIVOS;
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Finca', usuario: 'propietariofinca', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Vecina', usuario: 'propietariovecina', modulos });
  referencias = await crearReferencias(cuenta.propietario);
  referenciasAjenas = await crearReferencias(otraCuenta.propietario);
  terminadoId = await articuloNuevo(cuenta, { tipoDeInventario: 'producto_terminado', manejaLotes: true });
  materiaPrimaId = await articuloNuevo(cuenta, { tipoDeInventario: 'materia_prima' });
  articuloAjenoId = await articuloNuevo(otraCuenta, { tipoDeInventario: 'producto_terminado', manejaLotes: true });
  cultivoId = (await listar(cuenta, 'cultivos')).find((cultivo) => cultivo.nombre === 'Maíz')!.id;
});

describe('catálogos sugeridos de Cultivos', () => {
  it('la primera vez que se listan traen lo sugerido, con rubros ligados a sus tipos de labor', async () => {
    const rubros = await listar(cuenta, 'rubros');
    const tipos = await listar(cuenta, 'tipos-de-labor');
    const corte = tipos.find((tipo) => tipo.nombre === 'Corte');

    expect(rubros.map((rubro) => rubro.nombre)).toContain('Curado y clasificación');
    expect(rubros[0]?.nombre).toBe('Preparación de tierra');
    expect(corte).toMatchObject({ rubroNombre: 'Cosecha', esCosecha: true });
    expect(tipos.find((tipo) => tipo.nombre === 'Curado')).toMatchObject({ esTransformacion: true });
    expect((await listar(cuenta, 'destinos')).map((destino) => destino.nombre)).toEqual(
      expect.arrayContaining(['Grano', 'Silo', 'Forraje verde', 'Elote']),
    );
  });

  it('los cultivos traen sus tiempos sugeridos y el tratamiento de la papaya y el café', async () => {
    const cultivos = await listar(cuenta, 'cultivos');
    const por = (nombre: string) => cultivos.find((cultivo) => cultivo.nombre === nombre);

    expect(por('Papaya')).toMatchObject({ clase: 'semipermanente', tratamientoDeSiembra: 'ciclo_productivo' });
    expect(por('Café')).toMatchObject({ clase: 'permanente', tratamientoDeSiembra: 'plantacion' });
    expect(por('Maíz')).toMatchObject({ clase: 'anual', tratamientoDeSiembra: null, diasDeCiclo: 150 });
  });

  it('no se vuelven a sembrar ni pisan lo que la empresa cambió', async () => {
    const antes = await listar(cuenta, 'destinos');
    const silo = antes.find((destino) => destino.nombre === 'Silo')!;
    await cuenta.propietario.put(`${BASE}/destinos/${silo.id}`, { nombre: 'Silo de trinchera', activo: true });

    const despues = await listar(cuenta, 'destinos');

    expect(despues).toHaveLength(antes.length);
    expect(despues.map((destino) => destino.nombre)).toContain('Silo de trinchera');
    expect(despues.map((destino) => destino.nombre)).not.toContain('Silo');
  });

  it('cada empresa tiene su propia copia', async () => {
    const mias = await listar(cuenta, 'cultivos');
    const ajenos = await listar(otraCuenta, 'cultivos');

    expect(ajenos.length).toBe(mias.length);
    expect(ajenos.map((cultivo) => cultivo.id)).not.toEqual(expect.arrayContaining([mias[0]!.id]));
  });
});

describe('cultivos por API', () => {
  it('un cultivo anual no admite tratamiento ni meses de formación', async () => {
    const datos = { clase: 'anual', tratamientoDeSiembra: 'plantacion', activo: true };

    const respuesta = await cuenta.propietario.post(`${BASE}/cultivos`, { nombre: 'Sorgo', ...datos });

    expect(respuesta.estado).toBe(400);
  });

  it('una planta que dura sin tratamiento queda como plantación', async () => {
    const creado = await cuenta.propietario.post(`${BASE}/cultivos`, {
      nombre: 'Rambután',
      clase: 'permanente',
      mesesDeFormacion: 48,
      activo: true,
    });

    expect(creado.estado).toBe(201);
    expect(creado.cuerpo).toMatchObject({ tratamientoDeSiembra: 'plantacion', mesesDeFormacion: 48 });
  });

  it('el nombre no se repite aunque cambien mayúsculas o tildes', async () => {
    const repetido = await cuenta.propietario.post(`${BASE}/cultivos`, {
      nombre: 'MAIZ',
      clase: 'anual',
      activo: true,
    });

    expect(repetido.estado).toBe(409);
  });
});

describe('variedades por API', () => {
  const ruta = () => `${BASE}/cultivos/${cultivoId}/variedades`;

  it('se registran, se listan y se inactivan con rastro', async () => {
    const creada = await cuenta.propietario.post(ruta(), { nombre: 'Criollo amarillo', activo: true });
    const inactiva = await cuenta.propietario.put(`${ruta()}/${creada.cuerpo.id}`, {
      nombre: 'Criollo amarillo',
      activo: false,
    });

    expect(creada.estado).toBe(201);
    expect(inactiva.cuerpo).toMatchObject({ activo: false, cultivoId });
    expect((await cuenta.propietario.get(ruta())).cuerpo).toContainEqual(inactiva.cuerpo);
    expect((await auditoriaDe(creada.cuerpo.id)).map((e) => e.accion)).toEqual(['inactivar']);
  });

  it('el nombre no se repite dentro del cultivo', async () => {
    await cuenta.propietario.post(ruta(), { nombre: 'Blanco', activo: true });

    expect((await cuenta.propietario.post(ruta(), { nombre: 'blanco', activo: true })).estado).toBe(409);
  });

  it('un cultivo de otra cuenta responde que no existe', async () => {
    const ajeno = `${BASE}/cultivos/${(await listar(otraCuenta, 'cultivos'))[0]!.id}/variedades`;

    expect((await cuenta.propietario.get(ajeno)).estado).toBe(404);
    expect((await cuenta.propietario.post(ajeno, { nombre: 'Intruso', activo: true })).estado).toBe(404);
    expect((await cuenta.propietario.get(`${BASE}/cultivos/${randomUUID()}/variedades`)).estado).toBe(404);
  });

  it('se eliminan con rastro y solo con el permiso de eliminar cultivos', async () => {
    const creada = await cuenta.propietario.post(ruta(), { nombre: 'Para borrar', activo: true });
    const editor = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Editor',
      apellidos: 'Variedades',
      permisos: ['cultivos.cultivos.ver', 'cultivos.cultivos.editar'],
    });
    const url = `${ruta()}/${creada.cuerpo.id}`;

    expect((await editor.delete(url)).estado).toBe(403);
    expect((await cuenta.propietario.delete(url)).estado).toBe(204);
    expect((await cuenta.propietario.delete(url)).estado).toBe(404);
    expect((await cuenta.propietario.get(ruta())).cuerpo).not.toContainEqual(creada.cuerpo);
    expect((await auditoriaDe(creada.cuerpo.id)).map((e) => e.accion)).toEqual(['eliminar']);
  });

  it('para registrar hace falta el permiso de editar cultivos', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Variedades',
      permisos: ['cultivos.cultivos.ver'],
    });

    expect((await lector.get(ruta())).estado).toBe(200);
    expect((await lector.post(ruta(), { nombre: 'Nueva', activo: true })).estado).toBe(403);
  });
});

describe('productos de un cultivo por API', () => {
  const ruta = () => `${BASE}/cultivos/${cultivoId}/productos`;

  it('se guardan, se listan con el nombre del artículo y se corrigen con rastro', async () => {
    const primera = await cuenta.propietario.put(ruta(), { productos: [producto(terminadoId)] });
    const grano = (await listar(cuenta, 'destinos'))[0]!;
    const segunda = await cuenta.propietario.put(ruta(), {
      productos: [producto(terminadoId, { destinoId: grano.id, cuentaEnProduccion: true })],
    });

    expect(primera.estado).toBe(200);
    expect(primera.cuerpo[0]).toMatchObject({ papel: 'principal', cuentaEnProduccion: true, destinoNombre: null });
    expect(segunda.cuerpo[0]).toMatchObject({ destinoNombre: grano.nombre });
    expect((await cuenta.propietario.get(ruta())).cuerpo).toEqual(segunda.cuerpo);
    expect((await auditoriaDe(cultivoId)).map((e) => e.accion)).toEqual(['corregir']);
  });

  it('un coproducto lleva precio de referencia y solo hay un principal', async () => {
    const otro = await articuloNuevo(cuenta, { tipoDeInventario: 'producto_terminado', manejaLotes: true });

    const sinPrecio = await cuenta.propietario.put(ruta(), {
      productos: [producto(terminadoId), producto(otro, { papel: 'coproducto', cuentaEnProduccion: false })],
    });
    const dosPrincipales = await cuenta.propietario.put(ruta(), { productos: [producto(terminadoId), producto(otro)] });

    expect(sinPrecio.estado).toBe(400);
    expect(dosPrincipales.estado).toBe(400);
  });

  it('un subproducto no cuenta en la producción', async () => {
    const otro = await articuloNuevo(cuenta, { tipoDeInventario: 'producto_terminado', manejaLotes: true });
    const subproducto = producto(otro, { papel: 'subproducto', precioDeReferencia: '1', cuentaEnProduccion: true });

    const respuesta = await cuenta.propietario.put(ruta(), { productos: [producto(terminadoId), subproducto] });

    expect(respuesta.estado).toBe(400);
  });

  it('el artículo debe ser un producto terminado de la empresa', async () => {
    const noTerminado = await cuenta.propietario.put(ruta(), { productos: [producto(materiaPrimaId)] });
    const ajeno = await cuenta.propietario.put(ruta(), { productos: [producto(articuloAjenoId)] });

    expect(noTerminado.estado).toBe(400);
    expect(noTerminado.cuerpo.error.mensaje).toContain('producto terminado');
    expect(ajeno.estado).toBe(400);
  });

  it('el artículo debe manejar lotes', async () => {
    const sinLotes = await articuloNuevo(cuenta, { tipoDeInventario: 'producto_terminado', manejaLotes: false });
    const respuesta = await cuenta.propietario.put(ruta(), { productos: [producto(sinLotes)] });

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('articulo_sin_lotes');
  });

  it('un destino de otra cuenta responde que no existe', async () => {
    const destinoAjeno = (await listar(otraCuenta, 'destinos'))[0]!.id;

    const respuesta = await cuenta.propietario.put(ruta(), {
      productos: [producto(terminadoId, { destinoId: destinoAjeno })],
    });

    expect(respuesta.estado).toBe(404);
  });

  it('para guardar hace falta el permiso de editar cultivos', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lector',
      apellidos: 'Productos',
      permisos: ['cultivos.cultivos.ver'],
    });

    expect((await lector.get(ruta())).estado).toBe(200);
    expect((await lector.put(ruta(), { productos: [] })).estado).toBe(403);
  });
});
