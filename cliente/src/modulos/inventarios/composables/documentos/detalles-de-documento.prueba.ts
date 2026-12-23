import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Documento } from '../../servicios/documentos.api';
import {
  destinoDeLaFicha,
  detallesDeLaFicha,
  detallesDeLaTarjeta,
  motivoDelDocumento,
  permisoParaAnularDocumento,
  resumenDeAnulacion,
  textoDeLaFel,
  tituloDeDocumento,
} from './detalles-de-documento';

const documento = (datos: Partial<Documento>): Documento => ({
  id: 'd1',
  clase: 'entrada_manual',
  numero: 12,
  fecha: '2026-11-20',
  bodegaId: 'b1',
  bodegaNombre: 'Principal',
  documentoDeCompraId: null,
  documentoRelacionadoId: null,
  bodegaDeDestinoId: null,
  bodegaDeDestinoNombre: null,
  estadoDeTraslado: null,
  causa: 'aporte',
  destino: null,
  conceptoDeGastoId: null,
  conceptoDeGastoNombre: null,
  activoFijoId: null,
  localidadId: null,
  departamentoId: null,
  entregadoA: null,
  soporte: 'Acta 4',
  observaciones: null,
  requiereFactura: false,
  serieFel: null,
  numeroFel: null,
  autorizacionFel: null,
  ajusteId: null,
  moduloDeOrigen: null,
  documentoDeOrigenId: null,
  estado: 'vigente',
  motivoDeAnulacion: null,
  avisos: [],
  costoTotal: '150.00',
  renglones: [],
  ...datos,
});

beforeEach(() => setActivePinia(createPinia()));

describe('detalles de un documento', () => {
  it('el título lleva la clase y el número', () => {
    expect(tituloDeDocumento(documento({}))).toBe('Entrada n.º 12');
    expect(tituloDeDocumento(documento({ clase: 'rebaja_de_costo', numero: 3 }))).toBe('Rebaja de costo n.º 3');
  });

  it('el motivo es la causa de la entrada o el destino de la salida', () => {
    expect(motivoDelDocumento(documento({}))).toBe('Aporte');
    expect(motivoDelDocumento(documento({ causa: null, destino: 'gasto' }))).toBe('Gasto (consumo)');
    expect(motivoDelDocumento(documento({ causa: null }))).toBe('');
  });

  it('sin permiso de costos no hay costo total en la tarjeta ni en la ficha', () => {
    const sinCostos = documento({ costoTotal: null });
    expect(detallesDeLaTarjeta(sinCostos).some((d) => d.etiqueta === 'Costo total')).toBe(false);
    expect(detallesDeLaFicha(sinCostos).some((d) => d.etiqueta === 'Costo total')).toBe(false);
    expect(detallesDeLaTarjeta(documento({})).some((d) => d.etiqueta === 'Costo total')).toBe(true);
  });

  it('la ficha de un documento anulado muestra el motivo de la anulación', () => {
    const anulado = documento({ estado: 'anulado', motivoDeAnulacion: 'Se registró dos veces' });
    const detalles = detallesDeLaFicha(anulado);
    expect(detalles).toContainEqual({ etiqueta: 'Estado', valor: 'Anulado' });
    expect(detalles).toContainEqual({ etiqueta: 'Motivo de la anulación', valor: 'Se registró dos veces' });
  });

  it('la salida especial se anula con su propio permiso y el documento de un ajuste no se anula desde su ficha', () => {
    expect(permisoParaAnularDocumento(documento({ clase: 'salida_especial' }))).toBe(
      'inventarios.salidas-especiales.anular',
    );
    expect(permisoParaAnularDocumento(documento({ clase: 'ajuste' }))).toBeNull();
  });

  it('una salida que otro módulo ordenó no se anula desde su ficha y muestra su destino', () => {
    const deGanaderia = documento({
      clase: 'salida_por_consumo',
      causa: null,
      destino: 'otro_modulo',
      moduloDeOrigen: 'ganaderia',
    });
    expect(permisoParaAnularDocumento(deGanaderia)).toBeNull();
    expect(motivoDelDocumento(deGanaderia)).toBe('Otro módulo (lo ordena su módulo)');
  });

  it('la salida especial de una venta anulada se anula aquí, avisando antes, y ya anulada no pide factura', () => {
    const porVenta = documento({ clase: 'salida_especial', moduloDeOrigen: 'cuentas-por-cobrar' });
    expect(permisoParaAnularDocumento(porVenta)).toBe('inventarios.salidas-especiales.anular');
    expect(resumenDeAnulacion(porVenta)).toContain('La venta sigue anulada.');
    expect(resumenDeAnulacion(documento({ clase: 'salida_especial' }))).toContain('mes abierto');
    expect(detallesDeLaFicha(porVenta)).toContainEqual({ etiqueta: 'Origen', valor: 'Por venta anulada' });
    const anulado = documento({ ...porVenta, estado: 'anulado', requiereFactura: true });
    expect(detallesDeLaFicha(anulado).map((d) => d.etiqueta)).not.toContain('Requiere factura');
    expect(permisoParaAnularDocumento(documento({ clase: 'salida_especial', moduloDeOrigen: 'otro' }))).toBeNull();
  });

  it('los documentos de una venta se anulan solo desde Ventas y cobros, con su propio nombre en pantalla', () => {
    expect(permisoParaAnularDocumento(documento({ clase: 'salida_por_venta' }))).toBeNull();
    expect(permisoParaAnularDocumento(documento({ clase: 'devolucion_de_venta' }))).toBeNull();
    expect(tituloDeDocumento(documento({ clase: 'salida_por_venta', numero: 3 }))).toBe('Salida por venta n.º 3');
    expect(tituloDeDocumento(documento({ clase: 'devolucion_de_venta', numero: 1 }))).toBe('Devolución de venta n.º 1');
  });

  it('los documentos de una producción se anulan solo desde su origen, con su propio nombre en pantalla', () => {
    expect(permisoParaAnularDocumento(documento({ clase: 'salida_a_produccion' }))).toBeNull();
    expect(permisoParaAnularDocumento(documento({ clase: 'entrada_de_produccion' }))).toBeNull();
    expect(tituloDeDocumento(documento({ clase: 'salida_a_produccion', numero: 2 }))).toBe('Salida a producción n.º 2');
    expect(tituloDeDocumento(documento({ clase: 'entrada_de_produccion', numero: 4 }))).toBe(
      'Entrada de producción n.º 4',
    );
  });

  it('la FEL se muestra con serie y autorización cuando existen y no aparece si falta el número', () => {
    expect(textoDeLaFel(documento({}))).toBeNull();
    expect(textoDeLaFel(documento({ numeroFel: '88' }))).toBe('88');
    const completa = documento({ serieFel: 'A', numeroFel: '88', autorizacionFel: 'abc' });
    expect(textoDeLaFel(completa)).toBe('A-88 (autorización abc)');
    expect(detallesDeLaFicha(completa)).toContainEqual({
      etiqueta: 'Factura FEL',
      valor: 'A-88 (autorización abc)',
    });
  });

  it('la causa de una salida especial se muestra como motivo', () => {
    expect(motivoDelDocumento(documento({ clase: 'salida_especial', causa: 'retiro_del_dueno' }))).toBe(
      'Retiro del dueño',
    );
  });
});

describe('traslados en la lista de movimientos', () => {
  const traslado = documento({
    clase: 'salida_de_traslado',
    causa: null,
    bodegaDeDestinoNombre: 'Zona norte',
    estadoDeTraslado: 'en_transito',
  });

  it('el motivo dice hacia dónde va', () => {
    expect(motivoDelDocumento(traslado)).toBe('Hacia Zona norte');
  });

  it('un traslado lleva a su boleta y el resto a la ficha del movimiento', () => {
    expect(destinoDeLaFicha(traslado).name).toBe('inventarios.traslados.ficha');
    expect(destinoDeLaFicha(documento({ clase: 'entrada_de_traslado' })).name).toBe('inventarios.traslados.ficha');
    expect(destinoDeLaFicha(documento({})).name).toBe('inventarios.movimientos.ficha');
  });
});
