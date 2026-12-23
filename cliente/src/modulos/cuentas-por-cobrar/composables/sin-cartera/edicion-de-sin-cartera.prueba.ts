import { describe, expect, it, vi } from 'vitest';
import type { PendienteSinCartera } from '../../servicios/tipos-de-sin-cartera';
import {
  alternarPendiente,
  claveDePendiente,
  filtrarPendientes,
  marcarVisibles,
  MAXIMO_POR_INGRESO,
  ordenarPendientes,
  resumenDeIngreso,
  totalesDePendientes,
} from './edicion-de-sin-cartera';

vi.mock('@/modulos/core/utilidades/formato', () => ({
  formatearMonto: (v: string) => `Q ${v}`,
  formatearFecha: String,
}));

const pendiente = (datos: Partial<PendienteSinCartera> = {}): PendienteSinCartera => ({
  documentoId: 'd1',
  clase: 'por_cobrar_sin_cartera',
  tipo: 'factura',
  serie: 'A',
  numero: '10',
  clienteId: 'c1',
  clienteNombre: 'Agropecuaria Peña',
  fechaEmision: '2026-10-01',
  total: '500.00',
  saldo: '120.10',
  impedimento: null,
  ...datos,
});
const aFavor = pendiente({ documentoId: 'd2', clase: 'saldo_a_favor_sin_cartera', saldo: '0.20' });
const sinCliente = pendiente({ documentoId: 'd3', clienteId: null, clienteNombre: null, impedimento: 'Sin cliente.' });

describe('bandeja por cobrar sin cartera', () => {
  it('ordena por nombre del cliente y deja al final lo que no tiene cliente', () => {
    const beto = pendiente({ documentoId: 'd4', clienteNombre: 'Beto' });
    const orden = ordenarPendientes([sinCliente, beto, pendiente()]).map((p) => p.documentoId);
    expect(orden).toEqual(['d1', 'd4', 'd3']);
  });

  it('busca por cliente sin tildes o por número, y filtra por clase', () => {
    const lista = [pendiente(), aFavor];
    expect(filtrarPendientes(lista, { texto: 'pena', clase: '' })).toHaveLength(2);
    expect(filtrarPendientes(lista, { texto: 'A-10', clase: 'saldo_a_favor_sin_cartera' })).toEqual([aFavor]);
    expect(filtrarPendientes(lista, { texto: 'zzz', clase: '' })).toEqual([]);
  });

  it('marca y desmarca sin pasar del máximo del servidor', () => {
    const llenas = Array.from({ length: MAXIMO_POR_INGRESO }, (_, i) => `k${i}`);
    expect(alternarPendiente(llenas, 'otra')).toHaveLength(MAXIMO_POR_INGRESO);
    expect(alternarPendiente(llenas, 'k0')).toHaveLength(MAXIMO_POR_INGRESO - 1);
    expect(marcarVisibles(llenas, [pendiente()])).toHaveLength(MAXIMO_POR_INGRESO);
  });

  it('«marcar todo» no marca lo que no puede entrar ni repite', () => {
    const clave = claveDePendiente(pendiente());
    expect(marcarVisibles([clave], [pendiente(), sinCliente, aFavor])).toEqual([clave, claveDePendiente(aFavor)]);
  });

  it('suma por separado lo por cobrar y lo a favor, sin errores de decimales', () => {
    expect(totalesDePendientes([pendiente(), pendiente({ saldo: '0.20' }), aFavor])).toEqual({
      cargos: 2,
      porCobrar: '120.30',
      abonos: 1,
      aFavor: '0.20',
    });
  });

  it('el resumen dice qué entra y solo nombra las clases que hay', () => {
    const soloCargos = resumenDeIngreso([pendiente()]);
    expect(soloCargos).toContain('Se ingresará 1 documento');
    expect(soloCargos).not.toContain('A favor del cliente');
    expect(resumenDeIngreso([pendiente(), aFavor])).toContain('A favor del cliente: 1 documento');
  });
});
