import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import {
  MODULOS_CON_INVENTARIO,
  existenciaDe,
  nuevoArticuloConExistencia,
  prepararBodegaConExistencia,
  type BodegaConExistencia,
} from './soporte/ayudantes-de-descarga.js';
import { AyudantesDeSanidad, RUTA_DE_APLICACIONES, auditadas } from './soporte/ayudantes-de-sanidad.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearArticulo, entrada } from './soporte/escenario-de-kardex.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const LOTES = '/api/ganaderia/lotes';
const SUMINISTROS = '/api/ganaderia/suministros';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let sinInventario: CuentaDePrueba;
let bodega: BodegaConExistencia;
let s: AyudantesDeSanidad;
let productoId: string;
let contador = 0;

const nuevoLote = async (): Promise<string> => {
  const n = ++contador;
  const datos = {
    codigo: `DI-${n}`,
    nombre: `Lote ${n}`,
    localidadId: s.localidadId,
    especie: 'bovino',
    finalidad: 'engorde',
    fechaDeInicio: '2026-09-01',
  };
  const creado = await cuenta.propietario.post(LOTES, datos);
  expect(creado.estado).toBe(201);
  return creado.cuerpo.id as string;
};

const suministro = (cambios: Record<string, unknown> = {}) => ({
  fecha: '2026-10-05',
  articuloId: bodega.articuloId,
  bodegaId: bodega.bodegaId,
  cantidad: '10',
  kilos: '460',
  ...cambios,
});

const documentoDe = async (id: string) => (await cuenta.propietario.get(`/api/inventarios/documentos/${id}`)).cuerpo;

beforeAll(async () => {
  const modulos = MODULOS_CON_INVENTARIO;
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'DescargaGan', usuario: 'propietariodescargagan', modulos });
  bodega = await prepararBodegaConExistencia(cuenta);
  s = new AyudantesDeSanidad(cuenta, await crearLocalidadDePrueba(cuenta.propietario, 'DG-1'));
  productoId = await s.crearProducto({ nombre: 'Oxitetraciclina', articuloId: bodega.articuloId });
  const sin = ['terceros', 'parcelas', 'ganaderia'];
  sinInventario = await darDeAltaCuenta(entorno, { nombre: 'SinInv', usuario: 'propietariosininvgan', modulos: sin });
});

describe('aplicar un producto descargando inventario, por API', () => {
  it('saca el artículo de la bodega y deja la salida ligada a la aplicación', async () => {
    const antes = Number(await existenciaDe(cuenta, bodega.articuloId));
    const animalId = await s.nuevoAnimal();

    const creada = await cuenta.propietario.post(
      RUTA_DE_APLICACIONES,
      s.aplicacion(animalId, { productoId, descarga: { bodegaId: bodega.bodegaId, cantidad: '2.5' } }),
    );

    expect(creada.estado).toBe(201);
    const { id, documentoDeInventarioId } = creada.cuerpo.aplicacion;
    expect(documentoDeInventarioId).not.toBeNull();
    expect(await documentoDe(documentoDeInventarioId)).toMatchObject({
      clase: 'salida_por_consumo',
      destino: 'otro_modulo',
      moduloDeOrigen: 'ganaderia',
      documentoDeOrigenId: id,
    });
    expect(Number(await existenciaDe(cuenta, bodega.articuloId))).toBe(antes - 2.5);
  });

  it('un producto sin artículo no descarga; sin existencia, no deja nada guardado', async () => {
    const animalId = await s.nuevoAnimal();
    const sinArticulo = await s.crearProducto({ nombre: 'Sin artículo' });
    const descarga = { bodegaId: bodega.bodegaId, cantidad: '1' };

    const a = await cuenta.propietario.post(
      RUTA_DE_APLICACIONES,
      s.aplicacion(animalId, { productoId: sinArticulo, descarga }),
    );
    const grande = { bodegaId: bodega.bodegaId, cantidad: '100000' };
    const b = await cuenta.propietario.post(
      RUTA_DE_APLICACIONES,
      s.aplicacion(animalId, { productoId, descarga: grande }),
    );

    expect(a.cuerpo.error.codigo).toBe('producto_sanitario_sin_articulo');
    expect(b.cuerpo.error.codigo).toBe('existencia_negativa');
    const lista = await cuenta.propietario.get(`${RUTA_DE_APLICACIONES}?animalId=${animalId}`);
    expect(lista.cuerpo).toEqual([]);
  });

  it('con Inventarios apagado en la cuenta, descargar falla pero registrar sin descarga sigue valiendo', async () => {
    const localidadId = await crearLocalidadDePrueba(sinInventario.propietario, 'DG-S');
    const ayuda = new AyudantesDeSanidad(sinInventario, localidadId);
    ayuda.productoId = await ayuda.crearProducto({ nombre: 'Ivermectina' });
    const animalId = await ayuda.nuevoAnimal();

    const con = await sinInventario.propietario.post(
      RUTA_DE_APLICACIONES,
      ayuda.aplicacion(animalId, { descarga: { bodegaId: crypto.randomUUID(), cantidad: '1' } }),
    );
    const sin = await sinInventario.propietario.post(RUTA_DE_APLICACIONES, ayuda.aplicacion(animalId));

    expect(con.estado).toBeGreaterThanOrEqual(400);
    expect(sin.estado).toBe(201);
  });
});

describe('descargar un artículo que maneja lotes, por API', () => {
  it('exige el lote de Inventarios y, con él, descarga la aplicación y el suministro', async () => {
    const articuloId = await crearArticulo(cuenta.propietario, bodega.referencias, { manejaLotes: true });
    const loteInv = (await cuenta.propietario.post(`/api/inventarios/articulos/${articuloId}/lotes`, { codigo: 'M-1' }))
      .cuerpo.id as string;
    const ingreso = await entrada(cuenta.propietario, {
      bodegaId: bodega.bodegaId,
      fecha: '2026-03-01',
      renglones: [{ articuloId, cantidad: '50', costoTotal: '100.00', loteId: loteInv }],
    });
    expect(ingreso.estado).toBe(201);
    const producto = await s.crearProducto({ nombre: 'Vacuna con lote', articuloId });
    const animalId = await s.nuevoAnimal();
    const sinLote = { bodegaId: bodega.bodegaId, cantidad: '2' };

    const rechazada = await cuenta.propietario.post(
      RUTA_DE_APLICACIONES,
      s.aplicacion(animalId, { productoId: producto, descarga: sinLote }),
    );
    const aplicada = await cuenta.propietario.post(
      RUTA_DE_APLICACIONES,
      s.aplicacion(animalId, { productoId: producto, descarga: { ...sinLote, loteId: loteInv } }),
    );
    const suministrado = await cuenta.propietario.post(
      `${LOTES}/${await nuevoLote()}/suministros`,
      suministro({ articuloId, cantidad: '3', loteId: loteInv }),
    );

    expect(rechazada.cuerpo.error.codigo).toBe('lote_obligatorio');
    expect(aplicada.estado).toBe(201);
    expect(suministrado.estado).toBe(201);
    expect(Number(await existenciaDe(cuenta, articuloId))).toBe(45);
  });
});

describe('suministros de alimento por API', () => {
  it('dan alimento a un lote, descargan la bodega y quedan ligados a su salida', async () => {
    const loteId = await nuevoLote();
    const antes = Number(await existenciaDe(cuenta, bodega.articuloId));

    const creado = await cuenta.propietario.post(`${LOTES}/${loteId}/suministros`, suministro());

    expect(creado.estado).toBe(201);
    expect(creado.cuerpo).toMatchObject({ loteId, cantidad: '10.000', kilos: '460.00', estado: 'vigente' });
    expect(await documentoDe(creado.cuerpo.documentoDeInventarioId)).toMatchObject({
      destino: 'otro_modulo',
      moduloDeOrigen: 'ganaderia',
      documentoDeOrigenId: creado.cuerpo.id,
    });
    expect(Number(await existenciaDe(cuenta, bodega.articuloId))).toBe(antes - 10);
    const lista = await cuenta.propietario.get(`${SUMINISTROS}?loteId=${loteId}`);
    expect(lista.cuerpo.map((x: { id: string }) => x.id)).toEqual([creado.cuerpo.id]);
    expect((await sinInventario.propietario.get(`${SUMINISTROS}/${creado.cuerpo.id}`)).estado).toBe(404);
  });

  it('anular devuelve el alimento a la bodega, deja la auditoría y no se repite', async () => {
    const loteId = await nuevoLote();
    const creado = (await cuenta.propietario.post(`${LOTES}/${loteId}/suministros`, suministro())).cuerpo;
    const antes = Number(await existenciaDe(cuenta, bodega.articuloId));

    const anulado = await cuenta.propietario.post(`${SUMINISTROS}/${creado.id}/anulacion`, {
      motivo: 'Lote equivocado',
    });
    const repetido = await cuenta.propietario.post(`${SUMINISTROS}/${creado.id}/anulacion`, {
      motivo: 'Lote equivocado',
    });

    expect(anulado.cuerpo).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Lote equivocado' });
    expect(repetido.cuerpo.error.codigo).toBe('cambio_sin_efecto');
    expect(Number(await existenciaDe(cuenta, bodega.articuloId))).toBe(antes + 10);
    expect(await auditadas('ganaderia.suministros', 'anular', creado.id)).toHaveLength(1);
  });

  it('rechaza datos inválidos, un lote ajeno y una existencia insuficiente sin dejar nada', async () => {
    const loteId = await nuevoLote();
    const otroArticulo = await nuevoArticuloConExistencia({ cuenta, ...bodega });

    const cero = await cuenta.propietario.post(`${LOTES}/${loteId}/suministros`, suministro({ cantidad: '0' }));
    const anterior = await cuenta.propietario.post(
      `${LOTES}/${loteId}/suministros`,
      suministro({ fecha: '2026-08-01' }),
    );
    const datosDeAjena = { nombre: 'AjenaInv', usuario: 'propietarioajenainvgan', modulos: MODULOS_CON_INVENTARIO };
    const ajena = await darDeAltaCuenta(entorno, datosDeAjena);
    const ajeno = await ajena.propietario.post(`${LOTES}/${loteId}/suministros`, suministro());
    const sinBodega = await sinInventario.propietario.post(`${LOTES}/${loteId}/suministros`, suministro());
    const mucho = suministro({ articuloId: otroArticulo, cantidad: '1000' });
    const sinExistencia = await cuenta.propietario.post(`${LOTES}/${loteId}/suministros`, mucho);

    expect(cero.cuerpo.error.codigo).toBe('suministro_invalido');
    expect(anterior.cuerpo.error.codigo).toBe('suministro_invalido');
    expect(ajeno.estado).toBe(404);
    // Sin Inventarios el permiso de dar alimento ni siquiera se ofrece.
    expect(sinBodega.estado).toBe(403);
    expect(sinExistencia.cuerpo.error.codigo).toBe('existencia_negativa');
    expect((await cuenta.propietario.get(`${SUMINISTROS}?loteId=${loteId}`)).cuerpo).toEqual([]);
  });

  it('pide el permiso de cada acción', async () => {
    const loteId = await nuevoLote();
    const creado = (await cuenta.propietario.post(`${LOTES}/${loteId}/suministros`, suministro())).cuerpo;
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'SoloVer',
      apellidos: 'Suministros',
      permisos: ['ganaderia.suministros.ver'],
    });

    expect((await lector.get(`${SUMINISTROS}/${creado.id}`)).estado).not.toBe(403);
    expect((await lector.post(`${LOTES}/${loteId}/suministros`, suministro())).estado).toBe(403);
    expect((await lector.post(`${SUMINISTROS}/${creado.id}/anulacion`, { motivo: 'Lote equivocado' })).estado).toBe(
      403,
    );
  });

  it('un suministro no se borra ni se cambia salvo su anulación, y el kardex sigue cuadrado', async () => {
    const filas = await comoPropietario(
      `select has_table_privilege('arrancar_app', 'ganaderia.suministros', 'delete') as borrar,
              has_column_privilege('arrancar_app', 'ganaderia.suministros', 'cantidad', 'update') as cantidad,
              has_column_privilege('arrancar_app', 'ganaderia.suministros', 'estado', 'update') as estado`,
      [],
    );

    expect(filas[0]).toEqual({ borrar: false, cantidad: false, estado: true });
    expect(await cuadreDelKardex(cuenta.empresaId)).toEqual([]);
  });
});
