import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { ExistenciaNegativa } from '../../../dominio/costeo/errores.js';
import { DocumentoInvalido } from '../../../dominio/errores-de-kardex.js';
import {
  DevolucionDeVentaMayorQueLaSalida,
  DocumentoDeOtroModulo,
  SalidaConDevoluciones,
} from '../../../dominio/errores-de-venta.js';
import { dependenciasDeVentasEnMemoria } from '../../../pruebas/dobles-de-ventas.js';
import { ARTICULO, BODEGA, EscenarioDelKardex } from '../../../pruebas/escenario-del-kardex.js';
import { AnularDocumento } from '../movimientos/anular-documento.js';
import { AnularDocumentoDeOrigen } from './anular-documento-de-origen.js';
import { RegistrarDevolucionDeVenta } from './registrar-devolucion-de-venta.js';
import { RegistrarSalidaPorVenta } from './registrar-salida-por-venta.js';

const MODULO = 'cuentas-por-cobrar';

let e: EscenarioDelKardex;
let salidaPorVenta: RegistrarSalidaPorVenta;
let devolucionDeVenta: RegistrarDevolucionDeVenta;
let anularDeOrigen: AnularDocumentoDeOrigen;

beforeEach(() => {
  e = new EscenarioDelKardex();
  const dependencias = dependenciasDeVentasEnMemoria(e.dependencias, e.kardex);
  salidaPorVenta = new RegistrarSalidaPorVenta(dependencias);
  devolucionDeVenta = new RegistrarDevolucionDeVenta(dependencias);
  anularDeOrigen = new AnularDocumentoDeOrigen(dependencias);
});

const vender = (ventaId: string, cantidad: string, fecha = '2026-09-05') =>
  salidaPorVenta.ejecutar(e.operador, {
    origen: { modulo: MODULO, documentoId: ventaId },
    bodegaId: BODEGA,
    fecha,
    renglones: [{ articuloId: ARTICULO, cantidad }],
  });

const devolver = (devolucionId: string, movimientoDeSalidaId: string, cantidad: string) =>
  devolucionDeVenta.ejecutar(e.operador, {
    origen: { modulo: MODULO, documentoId: devolucionId },
    fecha: '2026-09-06',
    renglones: [{ movimientoDeSalidaId, cantidad }],
  });

const documentoDe = (id: string) => e.kardex.documentosGuardados.get(id)!;

describe('inventarios.registrar_salida_por_venta', () => {
  it('saca de la bodega lo vendido al costo del método y lo deja ligado a su origen', async () => {
    await e.registrarEntrada();

    const respuesta = await vender('venta-1', '40');

    expect(respuesta).toMatchObject({
      costoCentavos: 8_000,
      porLinea: [{ articuloId: ARTICULO, costoCentavos: 8_000 }],
    });
    expect(documentoDe(respuesta.documentoId)).toMatchObject({
      clase: 'salida_por_venta',
      moduloDeOrigen: MODULO,
      documentoDeOrigenId: 'venta-1',
      destino: null,
      bodegaId: BODEGA,
    });
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(60_0000n);
    expect(e.kardex.saldos.get(ARTICULO)).toMatchObject({ cantidad: 60_0000n, valor: 12_000n });
  });

  it('es idempotente: repetir la orden devuelve la misma salida y no mueve el kardex', async () => {
    await e.registrarEntrada();
    const primera = await vender('venta-1', '40');
    const movimientos = e.kardex.movimientos.length;

    const repetida = await vender('venta-1', '40');

    expect(repetida).toEqual(primera);
    expect(e.kardex.movimientos).toHaveLength(movimientos);
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(60_0000n);
  });

  it('toma el candado de los artículos antes de buscar si ya existe (dos órdenes iguales no crean dos)', async () => {
    await e.registrarEntrada();
    e.kardex.orden.length = 0;

    await vender('venta-1', '10');

    expect(e.kardex.orden[0]).toBe('bloquear');
  });

  it('dos ventas distintas son dos salidas', async () => {
    await e.registrarEntrada();

    const a = await vender('venta-1', '10');
    const b = await vender('venta-2', '10');

    expect(a.documentoId).not.toBe(b.documentoId);
  });

  it('no deja la existencia negativa ni vende antes de la entrada', async () => {
    await e.registrarEntrada();

    await expect(vender('venta-1', '101')).rejects.toThrow(ExistenciaNegativa);
    await expect(vender('venta-2', '10', '2026-08-31')).rejects.toThrow(ExistenciaNegativa);
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(100_0000n);
  });

  it('rechaza una venta sin renglones', async () => {
    await expect(
      salidaPorVenta.ejecutar(e.operador, {
        origen: { modulo: MODULO, documentoId: 'venta-1' },
        bodegaId: BODEGA,
        fecha: '2026-09-05',
        renglones: [],
      }),
    ).rejects.toThrow(DocumentoInvalido);
  });
});

describe('inventarios.registrar_devolucion_de_venta', () => {
  it('devuelve a la bodega al costo vigente de la salida y es idempotente', async () => {
    await e.registrarEntrada();
    const venta = await vender('venta-1', '40');

    const devolucion = await devolver('devolucion-1', venta.porLinea[0]!.movimientoId, '40');
    const repetida = await devolver('devolucion-1', venta.porLinea[0]!.movimientoId, '40');

    expect(devolucion).toMatchObject({ costoCentavos: 8_000 });
    expect(repetida).toEqual(devolucion);
    expect(documentoDe(devolucion.documentoId)).toMatchObject({
      clase: 'devolucion_de_venta',
      moduloDeOrigen: MODULO,
      documentoDeOrigenId: 'devolucion-1',
    });
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(100_0000n);
    expect(e.kardex.saldos.get(ARTICULO)).toMatchObject({ cantidad: 100_0000n, valor: 20_000n });
  });

  it('venta, compra con fecha anterior y devolución: el saldo queda como si la venta nunca hubiera salido', async () => {
    await e.registrarEntrada();
    const venta = await vender('venta-1', '40');
    const devolucion = await devolver('devolucion-1', venta.porLinea[0]!.movimientoId, '40');

    await e.registrarEntrada({ fecha: '2026-09-02', renglones: e.compra('100', '400.00') });

    const costoDeLaVenta = e.kardex.movimientos.find((m) => m.id === venta.porLinea[0]!.movimientoId)!.costoTotal;
    const costoDeLaDevolucion = e.kardex.movimientos.find(
      (m) => m.id === devolucion.porLinea[0]!.movimientoId,
    )!.costoTotal;
    expect(costoDeLaVenta).toBe(-12_000n);
    expect(costoDeLaDevolucion).toBe(12_000n);
    expect(e.kardex.saldos.get(ARTICULO)).toMatchObject({ cantidad: 200_0000n, valor: 60_000n });
  });

  it('permite devolver en partes y no más de lo vendido', async () => {
    await e.registrarEntrada();
    const venta = await vender('venta-1', '40');
    const salida = venta.porLinea[0]!.movimientoId;

    const parte = await devolver('devolucion-1', salida, '10');
    await devolver('devolucion-2', salida, '30');

    expect(parte.costoCentavos).toBe(2_000);
    await expect(devolver('devolucion-3', salida, '1')).rejects.toThrow(DevolucionDeVentaMayorQueLaSalida);
  });

  it('no devuelve una salida que no es de una venta', async () => {
    await e.registrarEntrada();
    await e.registrarSalida('10');
    const consumo = e.kardex.movimientos.find((m) => m.tipo === 'salida')!;

    await expect(devolver('devolucion-1', consumo.id, '5')).rejects.toThrow(RecursoNoEncontrado);
  });
});

describe('inventarios.anular_documento_de_origen (A-14)', () => {
  const anular = (clase: 'salida_por_venta' | 'devolucion_de_venta', documentoId: string) =>
    anularDeOrigen.ejecutar(e.operador, { origen: { modulo: MODULO, documentoId }, clase, motivo: 'Venta anulada' });

  it('anula la salida desde su origen: devuelve la mercadería, audita y publica', async () => {
    await e.registrarEntrada();
    const venta = await vender('venta-1', '40');

    const anulada = await anular('salida_por_venta', 'venta-1');

    expect(anulada.documentoId).toBe(venta.documentoId);
    expect(documentoDe(venta.documentoId).estado).toBe('anulado');
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(100_0000n);
    expect(e.auditoria.acciones()).toContain('inventarios.salidas-por-venta:anular');
    expect(e.publicador.nombres()).toContain('inventarios.documento_anulado');
  });

  it('con el origen anulado, la misma venta puede volver a descargarse', async () => {
    await e.registrarEntrada();
    const primera = await vender('venta-1', '40');
    await anular('salida_por_venta', 'venta-1');

    const otra = await vender('venta-1', '40');

    expect(otra.documentoId).not.toBe(primera.documentoId);
  });

  it('no anula la salida mientras tenga devoluciones vigentes; sí al anular primero la devolución', async () => {
    await e.registrarEntrada();
    const venta = await vender('venta-1', '40');
    await devolver('devolucion-1', venta.porLinea[0]!.movimientoId, '10');

    await expect(anular('salida_por_venta', 'venta-1')).rejects.toThrow(SalidaConDevoluciones);
    await anular('devolucion_de_venta', 'devolucion-1');
    await anular('salida_por_venta', 'venta-1');

    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(100_0000n);
  });

  it('la anulación de una devolución no deja la existencia negativa', async () => {
    await e.registrarEntrada();
    const venta = await vender('venta-1', '100');
    await devolver('devolucion-1', venta.porLinea[0]!.movimientoId, '100');
    await vender('venta-2', '100', '2026-09-07');

    await expect(anular('devolucion_de_venta', 'devolucion-1')).rejects.toThrow(ExistenciaNegativa);
  });

  it('un origen sin documento vigente es no encontrado', async () => {
    await expect(anular('salida_por_venta', 'no-existe')).rejects.toThrow(RecursoNoEncontrado);
  });

  it('con el mes cerrado en Contabilidad no se anula, con el mismo código que el cierre de Inventarios', async () => {
    await e.registrarEntrada();
    const venta = await vender('venta-1', '40');
    e.estadoContable = { abierta: false, primerDiaAbierto: '2026-10-01', definitiva: false };

    const anulacion = anular('salida_por_venta', 'venta-1');

    await expect(anulacion).rejects.toMatchObject({
      codigo: 'mes_cerrado',
      message: expect.stringContaining('Septiembre ya está cerrado en Contabilidad. Pida al contador que lo reabra'),
    });
    expect(documentoDe(venta.documentoId).estado).toBe('vigente');
  });

  it('desde Inventarios, el documento de una venta no se anula: lo dice el módulo de origen', async () => {
    await e.registrarEntrada();
    const venta = await vender('venta-1', '40');
    const rutaDeInventarios = new AnularDocumento(e.dependencias, 'salida_por_venta');

    await expect(
      rutaDeInventarios.ejecutar(e.operador, { documentoId: venta.documentoId, motivo: 'Error' }, e.vista),
    ).rejects.toThrow(DocumentoDeOtroModulo);
    await expect(
      new AnularDocumento(e.dependencias, 'salida_por_venta').ejecutar(
        e.operador,
        { documentoId: venta.documentoId, motivo: 'Error', moduloDelOrigen: 'otro-modulo' },
        e.vista,
      ),
    ).rejects.toThrow(DocumentoDeOtroModulo);
    expect(documentoDe(venta.documentoId).estado).toBe('vigente');
  });
});
