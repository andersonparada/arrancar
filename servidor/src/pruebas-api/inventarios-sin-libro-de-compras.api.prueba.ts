/**
 * VCJ-0b: Inventarios funciona con Libro de compras apagado. Una cuenta solo con Inventarios recorre catálogo → entrada →
 * consumo interno → traslado → conteo → cierre. De lo que nace del libro, la bandeja responde
 * `requiere_libro_de_compras` y lo demás 403, porque sus permisos no existen sin el módulo (MOD-VIS-4). El consumo
 * interno no se admite en una cuenta que sí tiene el libro.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { cerrarMes, revisarMes } from './soporte/escenario-de-cierres.js';
import { abrirConteo, cerrarConteo, contar } from './soporte/escenario-de-conteos.js';
import { crearArticulo, crearBodega, entrada, kardexDe, prepararKardex } from './soporte/escenario-de-kardex.js';
import { existenciasPorBodega, trasladar } from './soporte/escenario-de-traslados.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const ID_AJENO = '00000000-0000-4000-8000-000000000000';
const periodo = `${HOY.slice(0, 7)}-01`;

const consumo = (bodegaId: string, articuloId: string, cambios: Record<string, unknown> = {}) => ({
  fecha: HOY,
  bodegaId,
  destino: 'consumo_interno',
  conceptoDeGastoId: null,
  localidadId: null,
  departamentoId: null,
  entregadoA: 'Pedro',
  observaciones: null,
  renglones: [{ articuloId, loteId: null, unidadId: null, cantidad: '10', costoTotal: null }],
  ...cambios,
});

describe('Inventarios con Libro de compras apagado', () => {
  let cliente: Awaited<ReturnType<typeof darDeAltaCuenta>>['propietario'];
  let empresaId: string;
  let bodegaId: string;
  let bodega2: string;
  let articuloId: string;

  beforeAll(async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'sinlibro',
      usuario: 'propietariosinlibro',
      modulos: ['inventarios'],
    });
    cliente = cuenta.propietario;
    empresaId = cuenta.empresaId;
    const referencias = await cliente
      .post('/api/inventarios/categorias', {
        nombre: 'Insumos',
        tipoDeInventarioPorOmision: 'mercaderia',
        activo: true,
      })
      .then(async (categoria) => {
        expect(categoria.estado).toBe(201);
        const unidades = (await cliente.get('/api/inventarios/unidades')).cuerpo as { id: string; nombre: string }[];
        return {
          categoriaId: categoria.cuerpo.id as string,
          unidadBaseId: unidades.find((unidad) => unidad.nombre === 'Libra')!.id,
          unidadDeCajaId: unidades.find((unidad) => unidad.nombre === 'Caja')!.id,
          conceptoDeGastoId: null as unknown as string,
        };
      });
    bodegaId = await crearBodega(cliente);
    bodega2 = await crearBodega(cliente);
    articuloId = await crearArticulo(cliente, referencias, { conceptoDeGastoId: null });
  });

  afterAll(async () => {
    expect(await cuadreDelKardex(empresaId)).toEqual([]);
  });

  it('el catálogo y la entrada manual funcionan sin el libro', async () => {
    const respuesta = await entrada(cliente, {
      bodegaId,
      fecha: HOY,
      renglones: [{ articuloId, cantidad: '100', costoTotal: '200.00' }],
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  });

  it('la salida a consumo interno no lleva concepto y cuesta Q20.00 por 10 lb', async () => {
    const respuesta = await cliente.post('/api/inventarios/salidas', consumo(bodegaId, articuloId));
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({
      destino: 'consumo_interno',
      conceptoDeGastoId: null,
      costoTotal: '20.00',
    });
    expect((await kardexDe(cliente, articuloId)).renglones.at(-1)).toMatchObject({ saldoCantidad: '90.0000' });
  });

  it('el consumo interno ignora un concepto que llegue y la salida a gasto no tiene concepto que elegir', async () => {
    const conConcepto = await cliente.post(
      '/api/inventarios/salidas',
      consumo(bodegaId, articuloId, { conceptoDeGastoId: ID_AJENO }),
    );
    expect(conConcepto.estado, JSON.stringify(conConcepto.cuerpo)).toBe(201);
    const aGasto = await cliente.post('/api/inventarios/salidas', consumo(bodegaId, articuloId, { destino: 'gasto' }));
    expect(aGasto.estado).toBe(400);
  });

  it('el traslado entre bodegas funciona', async () => {
    const traslado = await trasladar(cliente, {
      origen: bodegaId,
      destino: bodega2,
      fecha: HOY,
      renglones: [{ articuloId, cantidad: '30' }],
    });
    expect(traslado.estado, JSON.stringify(traslado.cuerpo)).toBe(201);
    expect(await existenciasPorBodega(cliente, articuloId)).toEqual({ [bodegaId]: '50.0000', [bodega2]: '30.0000' });
  });

  it('el conteo cuadra y el cierre del mes no revisa la bandeja', async () => {
    const conteo = (await abrirConteo(cliente, bodegaId, { fecha: HOY })).cuerpo;
    expect((await contar(cliente, conteo.id, { articuloId, contado: '50' })).estado).toBe(200);
    expect((await cerrarConteo(cliente, conteo.id)).estado).toBe(200);
    const revision = await revisarMes(cliente, periodo);
    expect(revision.estado, JSON.stringify(revision.cuerpo)).toBe(200);
    expect(JSON.stringify(revision.cuerpo)).not.toContain('lineas_por_recibir');
    const cerrado = await cerrarMes(cliente, periodo);
    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);
  });

  it('la bandeja pide el libro', async () => {
    for (const ruta of ['por-recibir', 'por-recibir/descartadas']) {
      const respuesta = await cliente.get(`/api/inventarios/${ruta}`);
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
      expect(respuesta.cuerpo.error.codigo).toBe('requiere_libro_de_compras');
    }
  });

  it('ni el propietario tiene permiso para recibir, devolver, rebajar, descartar, repartir costos o anular', async () => {
    const anulacion = { motivo: 'Prueba' };
    const llamadas = [
      cliente.get(`/api/inventarios/recepciones?documentoDeCompraId=${ID_AJENO}`),
      cliente.post('/api/inventarios/recepciones', {
        fecha: HOY,
        bodegaId,
        observaciones: null,
        renglones: [{ lineaId: ID_AJENO, articuloId, cantidad: '1', monto: '1.00' }],
      }),
      cliente.post(`/api/inventarios/recepciones/${ID_AJENO}/anular`, anulacion),
      cliente.post('/api/inventarios/devoluciones-a-proveedor', {
        fecha: HOY,
        lineaId: ID_AJENO,
        observaciones: null,
        renglones: [{ movimientoDeEntradaId: ID_AJENO, cantidad: '1' }],
      }),
      cliente.post(`/api/inventarios/devoluciones-a-proveedor/${ID_AJENO}/anular`, anulacion),
      cliente.post('/api/inventarios/rebajas-de-costo', {
        fecha: HOY,
        lineaId: ID_AJENO,
        monto: '1.00',
        base: 'valor',
        observaciones: null,
      }),
      cliente.post(`/api/inventarios/rebajas-de-costo/${ID_AJENO}/anular`, anulacion),
      cliente.post(`/api/inventarios/por-recibir/${ID_AJENO}/descartar`, { motivo: 'Prueba' }),
      cliente.post(`/api/inventarios/por-recibir/${ID_AJENO}/devolver`, {}),
      cliente.post(`/api/inventarios/costos-adicionales/${ID_AJENO}/anular`, anulacion),
    ];
    for (const respuesta of await Promise.all(llamadas)) {
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(403);
      expect(respuesta.cuerpo.error.codigo).toBe('sin_permiso');
    }
  });
});

describe('Inventarios con Libro de compras activo', () => {
  it('el consumo interno no se ofrece: se sigue sacando a gasto con su concepto', async () => {
    const e = await prepararKardex(entorno, 'conlibro');
    const entrada1 = await entrada(e.cuenta.propietario, {
      bodegaId: e.bodegaId,
      fecha: HOY,
      renglones: [{ articuloId: e.articuloId, cantidad: '100', costoTotal: '200.00' }],
    });
    expect(entrada1.estado).toBe(201);
    const respuesta = await e.cuenta.propietario.post('/api/inventarios/salidas', consumo(e.bodegaId, e.articuloId));
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(400);
  });
});
