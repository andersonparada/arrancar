import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { crearReferencias, datosDeArticulo } from './inventarios.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/cuentas-por-cobrar/productos';
const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let articuloId: string;
let terminadoId: string;

const datos = (cambios: Record<string, unknown> = {}) => ({
  nombre: 'Corte de cabello',
  codigo: null,
  tipo: 'servicio',
  articuloId: null,
  descarga: null,
  precio: '50.00',
  categoriaDeVenta: null,
  conceptoDeIngresoId: null,
  claseFiscal: 'gravada',
  activo: true,
  componentes: [],
  ...cambios,
});

/** La plantilla con filas: los valores se ponen por el título de su columna. */
async function libroCon(usuario: ClienteApi, filas: Record<string, unknown>[]): Promise<Buffer> {
  const plantilla = (await usuario.get(`${RUTA}/plantilla`)).cuerpo as Buffer;
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(plantilla as unknown as ExcelJS.Buffer);
  const hoja = libro.worksheets[0]!;
  filas.forEach((valores, indice) => {
    hoja.getRow(1).eachCell((celda, columna) => {
      const valor = valores[String(celda.value).replace(/\s*\*$/, '')];
      if (valor !== undefined) hoja.getRow(indice + 2).getCell(columna).value = valor as ExcelJS.CellValue;
    });
  });
  return Buffer.from(await libro.xlsx.writeBuffer());
}

const importar = (usuario: ClienteApi, contenido: Buffer, ensayo: boolean) =>
  usuario.subirImagen('POST', `${RUTA}/importar?ensayo=${ensayo}`, {
    nombreArchivo: 'productos.xlsx',
    tipoMime: TIPO_EXCEL,
    contenido,
  });

const fila = (cambios: Record<string, unknown> = {}) => ({
  Nombre: 'Flete',
  Tipo: 'Servicio',
  'Precio (con IVA si aplica)': '75.00',
  'Clase fiscal': 'Gravada',
  Activo: 'Sí',
  ...cambios,
});

beforeAll(async () => {
  const modulos = ['terceros', 'libro-de-compras', 'inventarios', 'libro-de-ventas', 'cuentas-por-cobrar'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Generada', usuario: 'propietariogenerado', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajeno', modulos });
  const referencias = await crearReferencias(cuenta.propietario);
  const articulo = await cuenta.propietario.post('/api/inventarios/articulos', datosDeArticulo(referencias));
  const terminado = await cuenta.propietario.post(
    '/api/inventarios/articulos',
    datosDeArticulo(referencias, { tipoDeInventario: 'producto_terminado' }),
  );
  articuloId = articulo.cuerpo.id;
  terminadoId = terminado.cuerpo.id;
});

describe('productos por API', () => {
  it('se registran, se listan y se cambian', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const id = creado.cuerpo.id;
    const cambiado = await cuenta.propietario.put(`${RUTA}/${id}`, datos({ nombre: 'Corte cambiado' }));

    expect(creado.estado).toBe(201);
    expect(creado.cuerpo).toMatchObject({ descarga: 'ninguna', componentes: [] });
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo).toEqual(cambiado.cuerpo);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toContainEqual(cambiado.cuerpo);
  });

  it('un artículo trae el nombre del de Inventarios y un platillo pide un producto terminado', async () => {
    const articulo = await cuenta.propietario.post(RUTA, datos({ nombre: 'Gaseosa', tipo: 'articulo', articuloId }));
    const platillo = await cuenta.propietario.post(
      RUTA,
      datos({ nombre: 'Desayuno típico', tipo: 'platillo', articuloId, descarga: 'receta' }),
    );
    const bueno = await cuenta.propietario.post(
      RUTA,
      datos({ nombre: 'Almuerzo', tipo: 'platillo', articuloId: terminadoId, descarga: 'receta' }),
    );

    expect(articulo.cuerpo).toMatchObject({ descarga: 'existencia', articuloNombre: expect.any(String) });
    expect(platillo.estado).toBe(400);
    expect(bueno.cuerpo).toMatchObject({ tipo: 'platillo', descarga: 'receta' });
  });

  it('el artículo de otra cuenta no se puede vender', async () => {
    const ajeno = await cuenta.propietario.post(
      RUTA,
      datos({ nombre: 'Fantasma', tipo: 'articulo', articuloId: crypto.randomUUID() }),
    );

    expect(ajeno.estado).toBe(400);
  });

  it('un combo guarda sus componentes y no admite otro combo', async () => {
    const cafe = await cuenta.propietario.post(RUTA, datos({ nombre: 'Café', precio: '8.00' }));
    const pan = await cuenta.propietario.post(RUTA, datos({ nombre: 'Pan', precio: '4.00' }));
    const componentes = [
      { productoId: cafe.cuerpo.id, cantidad: '1' },
      { productoId: pan.cuerpo.id, cantidad: '2' },
    ];

    const combo = await cuenta.propietario.post(
      RUTA,
      datos({ nombre: 'Desayuno', tipo: 'combo', precio: '10.00', componentes }),
    );
    const anidado = await cuenta.propietario.post(
      RUTA,
      datos({
        nombre: 'Doble',
        tipo: 'combo',
        precio: '20.00',
        componentes: [{ productoId: combo.cuerpo.id, cantidad: '2' }],
      }),
    );

    expect(combo.estado).toBe(201);
    expect(combo.cuerpo.componentes).toEqual([
      { productoId: cafe.cuerpo.id, productoNombre: 'Café', cantidad: '1.0000' },
      { productoId: pan.cuerpo.id, productoNombre: 'Pan', cantidad: '2.0000' },
    ]);
    expect(anidado.estado).toBe(400);
  });

  it('cambiar los componentes de un combo y quitarlo de la lista de uso', async () => {
    const cafe = await cuenta.propietario.post(RUTA, datos({ nombre: 'Café 2', precio: '8.00' }));
    const combo = await cuenta.propietario.post(
      RUTA,
      datos({
        nombre: 'Combo 2',
        tipo: 'combo',
        precio: '9.00',
        componentes: [{ productoId: cafe.cuerpo.id, cantidad: '1' }],
      }),
    );

    const enUso = await cuenta.propietario.delete(`${RUTA}/${cafe.cuerpo.id}`);
    const sinComponentes = await cuenta.propietario.delete(`${RUTA}/${combo.cuerpo.id}`);
    const libre = await cuenta.propietario.delete(`${RUTA}/${cafe.cuerpo.id}`);

    expect(enUso.estado).toBe(409);
    expect(sinComponentes.estado).toBe(204);
    expect(libre.estado).toBe(204);
  });

  it('el precio cambiado y el producto inactivado quedan en la auditoría', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos({ nombre: 'Auditado' }));
    await cuenta.propietario.put(`${RUTA}/${creado.cuerpo.id}`, datos({ nombre: 'Auditado', precio: '60.00' }));
    await cuenta.propietario.put(
      `${RUTA}/${creado.cuerpo.id}`,
      datos({ nombre: 'Auditado', precio: '60.00', activo: false }),
    );

    const entradas = await comoPropietario<{ accion: string; anterior: any }>(
      `select accion, anterior from core.auditoria
        where recurso = 'cuentas-por-cobrar.productos' and registro_id = $1 order by creado_en, id`,
      [creado.cuerpo.id],
    );

    expect(entradas.map((entrada) => entrada.accion)).toEqual(['corregir', 'inactivar']);
    expect(entradas[0]!.anterior).toMatchObject({ antes: { precio: '50.00' }, despues: { precio: '60.00' } });
  });

  it('el nombre y el código no se repiten', async () => {
    await cuenta.propietario.post(RUTA, datos({ nombre: 'Único', codigo: 'U-1' }));

    const mismoNombre = await cuenta.propietario.post(RUTA, datos({ nombre: 'único', codigo: 'U-2' }));
    const mismoCodigo = await cuenta.propietario.post(RUTA, datos({ nombre: 'Otro único', codigo: 'U-1' }));

    expect(mismoNombre.estado).toBe(409);
    expect(mismoCodigo.estado).toBe(409);
  });

  it('otra cuenta no los ve', async () => {
    const ajeno = await otraCuenta.propietario.post(RUTA, datos({ nombre: 'Solo de la otra' }));

    expect((await cuenta.propietario.get(`${RUTA}/${ajeno.cuerpo.id}`)).estado).toBe(404);
    expect((await otraCuenta.propietario.get(RUTA)).cuerpo).toEqual([ajeno.cuerpo]);
  });

  it('para registrar hace falta el permiso de crear y para eliminar, el suyo', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Lectura',
      permisos: ['cuentas-por-cobrar.productos.ver'],
    });
    const creado = await cuenta.propietario.post(RUTA, datos({ nombre: 'Protegido' }));

    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await lector.post(RUTA, datos())).estado).toBe(403);
    expect((await lector.delete(`${RUTA}/${creado.cuerpo.id}`)).estado).toBe(403);
    expect((await lector.get(`${RUTA}/exportar`)).estado).toBe(403);
    expect((await lector.get(`${RUTA}/plantilla`)).estado).toBe(403);
  });
});

describe('productos en Excel', () => {
  it('el ensayo no guarda nada y la importación sí, con el artículo por su código', async () => {
    const codigoDelArticulo = (
      (await cuenta.propietario.get(`/api/inventarios/articulos/${articuloId}`)).cuerpo as { codigo: string }
    ).codigo;
    const libro = await libroCon(cuenta.propietario, [
      fila({ Nombre: 'Flete importado' }),
      fila({ Nombre: 'Gaseosa importada', Tipo: 'Artículo', 'Artículo de Inventarios': codigoDelArticulo }),
    ]);

    const ensayo = await importar(cuenta.propietario, libro, true);
    const antes = (await cuenta.propietario.get(RUTA)).cuerpo as { nombre: string }[];
    const guardado = await importar(cuenta.propietario, libro, false);
    const despues = (await cuenta.propietario.get(RUTA)).cuerpo as { nombre: string; articuloId: string | null }[];

    expect(ensayo.cuerpo).toMatchObject({ guardado: false, errores: [] });
    expect(antes.map((p) => p.nombre)).not.toContain('Flete importado');
    expect(guardado.cuerpo).toMatchObject({ guardado: true, errores: [] });
    expect(despues.find((p) => p.nombre === 'Gaseosa importada')?.articuloId).toBe(articuloId);
  });

  it('todo o nada: una fila mala no deja entrar a las buenas', async () => {
    const libro = await libroCon(cuenta.propietario, [
      fila({ Nombre: 'Buena' }),
      fila({ Nombre: 'Mala', 'Precio (con IVA si aplica)': '0' }),
    ]);

    const guardado = await importar(cuenta.propietario, libro, false);

    expect(guardado.cuerpo.guardado).toBe(false);
    expect(guardado.cuerpo.errores.length).toBeGreaterThan(0);
    expect(((await cuenta.propietario.get(RUTA)).cuerpo as { nombre: string }[]).map((p) => p.nombre)).not.toContain(
      'Buena',
    );
  });

  it('un combo no entra por Excel: necesita sus componentes', async () => {
    const libro = await libroCon(cuenta.propietario, [fila({ Nombre: 'Combo sin componentes', Tipo: 'Combo' })]);

    const ensayo = await importar(cuenta.propietario, libro, true);

    expect(ensayo.cuerpo.errores.length).toBe(1);
  });

  it('exportar pide su permiso y entrega un libro de Excel', async () => {
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    expect(exportado.estado).toBe(200);
    expect((exportado.cuerpo as Buffer).subarray(0, 2).toString()).toBe('PK');
  });
});
