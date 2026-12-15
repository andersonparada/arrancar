import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Documento, RenglonDeDocumento } from '../../servicios/documentos.api';
import { conOpcionVacia, opcionesDeSalidasCorregibles } from './opciones-de-salidas-corregibles';

const renglon = (datos: Partial<RenglonDeDocumento> = {}): RenglonDeDocumento => ({
  movimientoId: 'm1',
  articuloId: 'a1',
  articuloCodigo: 'MAIZ',
  articuloNombre: 'Maíz',
  loteId: null,
  loteCodigo: null,
  cantidad: '10.0000',
  unidadBaseNombre: 'Quintal',
  cantidadEscrita: null,
  unidadEscritaSimbolo: null,
  costoUnitario: null,
  costoTotal: null,
  ...datos,
});

const documento = (datos: Partial<Documento>): Documento =>
  ({
    id: 'd1',
    clase: 'salida_por_consumo',
    numero: 1,
    fecha: '2026-10-05',
    estado: 'vigente',
    destino: 'gasto',
    renglones: [renglon()],
    ...datos,
  }) as Documento;

beforeEach(() => setActivePinia(createPinia()));

describe('salidas que un error de registro puede corregir', () => {
  it('ofrece las salidas vigentes del artículo, la más reciente primero', () => {
    const opciones = opcionesDeSalidasCorregibles(
      [
        documento({ numero: 1, fecha: '2026-09-01', renglones: [renglon({ movimientoId: 'viejo' })] }),
        documento({ numero: 2, fecha: '2026-10-01', renglones: [renglon({ movimientoId: 'nuevo' })] }),
      ],
      'a1',
      null,
    );
    expect(opciones.map((o) => o.valor)).toEqual(['nuevo', 'viejo']);
    expect(opciones[0]!.texto).toContain('Salida n.º 2');
  });

  it('no ofrece la salida que ordenó otro módulo: se anula desde su origen', () => {
    const opciones = opcionesDeSalidasCorregibles([documento({ destino: 'otro_modulo' })], 'a1', null);
    expect(opciones).toEqual([]);
  });

  it('no ofrece anuladas, otras clases, otros artículos ni otro lote', () => {
    const opciones = opcionesDeSalidasCorregibles(
      [
        documento({ estado: 'anulado' }),
        documento({ clase: 'entrada_manual' }),
        documento({ renglones: [renglon({ articuloId: 'a2' })] }),
        documento({ renglones: [renglon({ loteId: 'l1' })] }),
      ],
      'a1',
      null,
    );
    expect(opciones).toEqual([]);
  });

  it('una salida a obra de activo fijo no se ofrece: se anula o se corrige en Activos fijos', () => {
    expect(opcionesDeSalidasCorregibles([documento({ destino: 'obra_de_activo_fijo' })], 'a1', null)).toEqual([]);
  });

  it('con lote, solo las salidas de ese lote; la salida especial también se corrige', () => {
    const opciones = opcionesDeSalidasCorregibles(
      [
        documento({ clase: 'salida_especial', destino: null, renglones: [renglon({ loteId: 'l1' })] }),
        documento({ renglones: [renglon({ movimientoId: 'otro', loteId: 'l2' })] }),
      ],
      'a1',
      'l1',
    );
    expect(opciones).toHaveLength(1);
    expect(opciones[0]!.texto).toContain('Salida especial');
  });

  it('el selector dice qué pasa cuando no hay salidas', () => {
    expect(conOpcionVacia([])[0]!.texto).toBe('No hay salidas de este artículo para corregir');
    expect(conOpcionVacia([{ valor: 'x', texto: 'x' }])[0]!.texto).toBe('Elija la salida que corrige');
  });
});
