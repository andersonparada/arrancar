/**
 * «Me llegó» (ME-LLEGO, B2): entra mercadería antes de la factura con el costo estimado según el régimen, se completa el
 * precio, se devuelve antes de la factura y se anula, sin partidas de IVA ni documentos en el Libro de compras.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/inventarios.contratos.js';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { datosDeArticulo } from './inventarios.soporte.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import { consultar, HOY, registrarProveedor } from './soporte/escenario-de-documentos.js';
import { crearArticulo, kardexDe } from './soporte/escenario-de-kardex.js';
import {
  anotar,
  cuerpoDeDevolucion,
  cuerpoDeEntrada,
  RUTA_DEVOLUCIONES_SIN_FACTURA,
  RUTA_POR_FACTURAR,
} from './soporte/escenario-de-por-facturar.js';
import { prepararRecepciones, type EscenarioDeRecepciones } from './soporte/escenario-de-recepciones.js';
import { crearImagenPng, imagenMultipart } from './soporte/imagenes.js';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;
const eventos: Array<Record<string, any>> = [];

const propietario = () => e.cuenta.propietario;
const nuevoArticulo = () => crearArticulo(propietario(), e.referencias);
const saldo = async (articulo: string) => (await kardexDe(propietario(), articulo)).renglones.at(-1);
const detalle = async (id: string) => (await propietario().get(`${RUTA_POR_FACTURAR}/${id}`)).cuerpo;
const devolver = (id: string, movimientoId: string, cantidad: string) =>
  propietario().post(`${RUTA_POR_FACTURAR}/${id}/devoluciones`, cuerpoDeDevolucion(movimientoId, cantidad));

beforeAll(async () => {
  busEventos.suscribir('inventarios.entrada_por_facturar_registrada', (datos) => void eventos.push(datos));
  busEventos.suscribir('inventarios.devolucion_por_facturar', (datos) => void eventos.push(datos));
  e = await prepararRecepciones(entorno, 'porfacturar');
  const conDatos = await registrarProveedor(e.cuenta, 'Distribuidora La Siembra', {
    secciones: { 'libro-de-compras': { regimenIva: 'general', regimenIsr: 'utilidades' } },
  });
  e = { ...e, ...conDatos };
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

describe('anotar lo que llegó', () => {
  it('entra al costo sin el IVA acreditable, sin documento en el libro, y publica lo que queda por facturar', async () => {
    const articulo = await nuevoArticulo();
    const antes = await consultar('select id from libro_de_compras.documentos');

    const entrada = await anotar(e, [{ articuloId: articulo, cantidad: '40', monto: '11200.00' }], {
      numeroDeVale: ' V  15 ',
    });

    expect(entrada).toMatchObject({
      clase: 'entrada_por_facturar',
      situacion: 'por_facturar',
      numeroDeVale: 'V 15',
      costoTotal: '10000.00',
      ivaEstimado: '1200.00',
      proveedorNombre: 'Distribuidora La Siembra',
      porFacturar: [{ porFacturar: '40.0000', origenDelCosto: 'escrito' }],
      avisos: ['Pida la factura de esta entrega.'],
    });
    expect(await saldo(articulo)).toMatchObject({ saldoCantidad: '40.0000', saldoValor: '10000.00' });
    expect(await consultar('select id from libro_de_compras.documentos')).toHaveLength(antes.length);
    expect(eventos.at(-1)).toMatchObject({ documentoId: entrada.id, proveedorId: e.proveedorId });
  });

  it('sin datos fiscales del proveedor estima el costo completo y lo avisa', async () => {
    const { proveedorId } = await registrarProveedor(e.cuenta, 'Agroservicio sin datos');

    const entrada = await anotar(e, [{ articuloId: await nuevoArticulo(), cantidad: '40', monto: '11200.00' }], {
      proveedorId,
    });

    expect(entrada).toMatchObject({ costoTotal: '11200.00', ivaEstimado: '0.00' });
    expect(entrada.avisos.join(' ')).toContain('No se sabe el régimen del proveedor');
  });

  it('lo anotado sin precio conserva lo dicho de las otras líneas: el IVA y los galones', async () => {
    const { cuerpo: opciones } = await propietario().get(`${RUTA_POR_FACTURAR}/opciones`);
    const [diesel, otro] = [await nuevoArticulo(), await nuevoArticulo()];
    const combustibleId = opciones.combustibles[0].id;
    await propietario().post('/api/libro-de-compras/vigencias-de-combustible', {
      ...{ combustibleId, idpPorGalon: '1.30', porcentajeDeEtanol: '0.00' },
      ...{ vigenteDesde: '2026-01-01', vigenteHasta: null },
    });

    const pendiente = await anotar(e, [
      { articuloId: diesel, cantidad: '10', monto: '280.00', combustible: { combustibleId, galones: '10' } },
      { articuloId: otro, cantidad: '1' },
    ]);

    expect(pendiente.sinPrecio).toMatchObject([
      { montoEscrito: '280.00', precioConIva: true, combustibleId, galones: expect.stringContaining('10') },
      { montoEscrito: null, precioConIva: true, combustibleId: null, galones: null },
    ]);
  });

  it('sin precio propone la última compra; si nunca se compró, queda sin moverse hasta completarlo', async () => {
    const conocido = await nuevoArticulo();
    await anotar(e, [{ articuloId: conocido, cantidad: '10', monto: '2688.00' }]);
    const propuesto = await anotar(e, [{ articuloId: conocido, cantidad: '5' }]);
    expect(propuesto).toMatchObject({ costoTotal: '1200.00', porFacturar: [{ origenDelCosto: 'ultima_compra' }] });

    const nuevo = await nuevoArticulo();
    const pendiente = await anotar(e, [{ articuloId: nuevo, cantidad: '40' }]);
    expect(pendiente).toMatchObject({ situacion: 'falta_el_precio', costoTotal: null, renglones: [] });
    expect(pendiente.sinPrecio).toMatchObject([{ orden: 1, cantidad: '40.0000', montoEscrito: null }]);
    expect((await kardexDe(propietario(), nuevo)).renglones).toEqual([]);

    const completado = await propietario().put(`${RUTA_POR_FACTURAR}/${pendiente.id}/precio`, {
      precios: [{ orden: 1, monto: '11200.00' }],
    });
    expect(completado.estado, JSON.stringify(completado.cuerpo)).toBe(200);
    expect(completado.cuerpo).toMatchObject({ situacion: 'por_facturar', costoTotal: '10000.00', sinPrecio: [] });
    expect(await saldo(nuevo)).toMatchObject({ saldoCantidad: '40.0000', saldoValor: '10000.00' });

    const otraVez = await propietario().put(`${RUTA_POR_FACTURAR}/${pendiente.id}/precio`, { precios: [] });
    expect(otraVez.cuerpo.error.codigo).toBe('entrada_con_precio');
  });

  it('el reintento devuelve la misma entrada y dos conexiones a la vez dejan una sola', async () => {
    const articulo = await nuevoArticulo();
    const cuerpo = cuerpoDeEntrada(e, [{ articuloId: articulo, cantidad: '1', monto: '112.00' }]);

    const respuestas = await Promise.all([1, 2].map(() => propietario().post(RUTA_POR_FACTURAR, cuerpo)));
    const distinta = await propietario().post(RUTA_POR_FACTURAR, { ...cuerpo, observaciones: 'otra' });

    expect(respuestas.map((r) => r.estado)).toEqual([201, 201]);
    expect(respuestas[0]!.cuerpo.id).toBe(respuestas[1]!.cuerpo.id);
    expect(distinta.estado).toBe(409);
    expect(await saldo(articulo)).toMatchObject({ saldoCantidad: '1.0000' });
  });

  it('no repite el vale de un proveedor entre las entradas vigentes', async () => {
    const renglones = [{ articuloId: await nuevoArticulo(), cantidad: '1', monto: '112.00' }];
    const primera = await anotar(e, renglones, { numeroDeVale: 'abc-1' });
    const repetido = await propietario().post(
      RUTA_POR_FACTURAR,
      cuerpoDeEntrada(e, renglones, { numeroDeVale: 'ABC-1' }),
    );
    await propietario().post(`${RUTA_POR_FACTURAR}/${primera.id}/anular`, { motivo: 'Se anotó mal' });
    const despues = await propietario().post(
      RUTA_POR_FACTURAR,
      cuerpoDeEntrada(e, renglones, { numeroDeVale: 'ABC-1' }),
    );

    expect(repetido.estado).toBe(409);
    expect(repetido.cuerpo.error.mensaje).toContain('ese número de vale');
    expect(despues.estado).toBe(201);
  });
});

describe('devolver antes de la factura y anular', () => {
  it('sale al costo de su entrada y no al promedio: quedan 45 por 11,150 y por facturar 8,750 (caso 14)', async () => {
    const articulo = await nuevoArticulo();
    await anotar(e, [{ articuloId: articulo, cantidad: '10', monto: '2688.00' }]);
    const entrada = await anotar(e, [{ articuloId: articulo, cantidad: '40', monto: '11200.00' }]);
    const movimiento = entrada.porFacturar[0].movimientoId;

    const respuesta = await devolver(entrada.id, movimiento, '5');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({ clase: 'devolucion_por_facturar', costoTotal: '1250.00' });
    expect(await saldo(articulo)).toMatchObject({ saldoCantidad: '45.0000', saldoValor: '11150.00' });
    expect((await detalle(entrada.id)).porFacturar[0].porFacturar).toBe('35.0000');
    expect(eventos.at(-1)).toMatchObject({ entradaId: entrada.id, renglones: [{ costoCentavos: 125_000 }] });

    const demasiado = await devolver(entrada.id, movimiento, '36');
    expect(demasiado.cuerpo.error.codigo).toBe('devolucion_mayor_que_lo_por_facturar');
    const conDevolucion = await propietario().post(`${RUTA_POR_FACTURAR}/${entrada.id}/anular`, { motivo: 'x' });
    expect(conDevolucion.cuerpo.error.codigo).toBe('entrada_con_devoluciones');

    const anulada = await propietario().post(`${RUTA_DEVOLUCIONES_SIN_FACTURA}/${respuesta.cuerpo.id}/anular`, {
      motivo: 'No se devolvió',
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect((await detalle(entrada.id)).porFacturar[0].porFacturar).toBe('40.0000');
    expect(await saldo(articulo)).toMatchObject({ saldoCantidad: '50.0000', saldoValor: '12400.00' });

    const borrada = await propietario().post(`${RUTA_POR_FACTURAR}/${entrada.id}/anular`, { motivo: 'No llegó' });
    expect(borrada.estado, JSON.stringify(borrada.cuerpo)).toBe(200);
    expect((await detalle(entrada.id)).situacion).toBe('anulada');
    const rastro = await consultar<{ accion: string; recurso: string }>(
      'select accion, recurso from core.auditoria where registro_id = any($1::text[]) order by creado_en',
      [[entrada.id, respuesta.cuerpo.id]],
    );
    expect(rastro.map((r) => r.accion)).toEqual(['devolver', 'anular', 'anular']);
  });

  it('dos devoluciones a la vez no pasan de lo recibido, y sin precio no hay qué devolver', async () => {
    const entrada = await anotar(e, [{ articuloId: await nuevoArticulo(), cantidad: '10', monto: '112.00' }]);
    const movimiento = entrada.porFacturar[0].movimientoId;
    const respuestas = await Promise.all([
      devolver(entrada.id, movimiento, '8'),
      devolver(entrada.id, movimiento, '8'),
    ]);

    expect(respuestas.map((r) => r.estado).filter((estado) => estado === 201)).toHaveLength(1);
    expect((await detalle(entrada.id)).porFacturar[0].porFacturar).toBe('2.0000');

    const sinPrecio = await anotar(e, [{ articuloId: await nuevoArticulo(), cantidad: '4' }]);
    const sinQue = await devolver(sinPrecio.id, movimiento, '1');
    expect(sinQue.cuerpo.error.codigo).toBe('falta_el_precio');
    const anulada = await propietario().post(`${RUTA_POR_FACTURAR}/${sinPrecio.id}/anular`, { motivo: 'No llegó' });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect((await detalle(sinPrecio.id)).situacion).toBe('anulada');
  });
});

describe('cambiar el artículo con una entrada sin precio pendiente', () => {
  it.each(['la unidad base', 'si maneja lotes'])('no deja cambiar %s', async (cambio) => {
    const articulo = await nuevoArticulo();
    await anotar(e, [{ articuloId: articulo, cantidad: '40' }]);
    const cambios =
      cambio === 'la unidad base' ? { unidadBaseId: e.referencias.unidadDeCajaId } : { manejaLotes: true };

    const respuesta = await propietario().put(
      `/api/inventarios/articulos/${articulo}`,
      datosDeArticulo(e.referencias, { codigo: `PEND-${articulo.slice(0, 8)}`, ...cambios }),
    );

    expect(respuesta.cuerpo.error?.codigo).toBe('unidad_base_fija');
  });
});

describe('cuando ya se cerró el mes de la entrada', () => {
  const inicioDeMes = (atras: number) => {
    const [anio, mes] = HOY.split('-').map(Number);
    return new Date(Date.UTC(anio!, mes! - 1 - atras, 1)).toISOString().slice(0, 10);
  };

  it('se devuelve con fecha de un mes abierto, pero no se anula ni se devuelve con fecha del cerrado', async () => {
    const articulo = await nuevoArticulo();
    const fecha = inicioDeMes(1);
    const entrada = await anotar(e, [{ articuloId: articulo, cantidad: '40', monto: '11200.00' }], { fecha });
    const movimiento = entrada.porFacturar[0].movimientoId;
    const cierre = await cerrarMes(propietario(), fecha);
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);

    const enElCerrado = await propietario().post(`${RUTA_POR_FACTURAR}/${entrada.id}/devoluciones`, {
      ...cuerpoDeDevolucion(movimiento, '5'),
      fecha,
    });
    const anular = await propietario().post(`${RUTA_POR_FACTURAR}/${entrada.id}/anular`, { motivo: 'x' });
    const devolucion = await devolver(entrada.id, movimiento, '5');

    expect(enElCerrado.cuerpo.error.codigo).toBe('mes_cerrado');
    expect(anular.cuerpo.error.codigo).toBe('mes_cerrado');
    expect(devolucion.estado, JSON.stringify(devolucion.cuerpo)).toBe(201);
    expect((await detalle(entrada.id)).porFacturar[0].porFacturar).toBe('35.0000');
  });
});

describe('la foto del vale', () => {
  const subir = async (id: string, imagen: Awaited<ReturnType<typeof crearImagenPng>>, motivo = '') => {
    const { cuerpo, tipoContenido } = imagenMultipart(imagen);
    return propietario().enviarCrudo(`${RUTA_POR_FACTURAR}/${id}/foto${motivo}`, cuerpo, tipoContenido);
  };

  it('se sube, se reemplaza con motivo sin borrar la anterior y avisa si ya se usó en otro vale', async () => {
    const renglones = [{ articuloId: await nuevoArticulo(), cantidad: '1', monto: '112.00' }];
    const [una, otra] = [await anotar(e, renglones), await anotar(e, renglones)];
    const foto = await crearImagenPng(80, 60);

    const subida = await subir(una.id, foto);
    expect(subida.estado, JSON.stringify(subida.cuerpo)).toBe(200);
    expect(subida.cuerpo.tieneFoto).toBe(true);
    expect((await propietario().get(`${RUTA_POR_FACTURAR}/${una.id}/foto`)).estado).toBe(200);
    expect((await subir(otra.id, foto)).cuerpo.avisos).toEqual(['Esta foto ya se usó en otro vale.']);

    const sinMotivo = await subir(una.id, await crearImagenPng(90, 60));
    expect(sinMotivo.cuerpo.error.codigo).toBe('falta_el_motivo_de_la_foto');
    expect((await subir(una.id, await crearImagenPng(90, 60), '?motivo=Borrosa')).estado).toBe(200);
    const [reemplazada] = await consultar<{ total: string }>(
      'select count(*) as total from inventarios.fotos_reemplazadas_de_vales where documento_id = $1',
      [una.id],
    );
    expect(reemplazada!.total).toBe('1');
  });
});
