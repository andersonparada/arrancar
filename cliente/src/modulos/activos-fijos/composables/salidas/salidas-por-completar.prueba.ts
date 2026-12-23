import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { salidasPorCompletar } from './salidas-por-completar';

const conceptos = [{ id: 'c1', nombre: 'Aseo' }];
const descarte = {
  descarteId: 'd1',
  lineaId: 'l1',
  documento: 'A-1',
  numeroDeLinea: 2,
  fechaEmision: '2026-01-10',
  monto: '100.00',
  motivo: 'No es activo',
  pideCausa: false,
  causaPropuesta: null,
  conceptoPropuestoId: 'c1',
};
const costo = {
  costoId: 'k1',
  activoId: 'a1',
  codigoDelActivo: 'BC-1',
  fecha: '2026-02-01',
  monto: '50.00',
  conceptoPropuestoId: null,
};

beforeEach(() => setActivePinia(createPinia()));

describe('lo que falta por completar', () => {
  it('junta descartes y costos, cada uno con su permiso', () => {
    const salidas = salidasPorCompletar({ descartes: [descarte], costos: [costo], conceptos });
    expect(salidas.map(({ tipo, id, permiso }) => [tipo, id, permiso])).toEqual([
      ['descarte', 'd1', 'activos-fijos.bandeja.descartar'],
      ['costo', 'k1', 'activos-fijos.costos.crear'],
    ]);
    expect(salidas[0]!.titulo).toBe('línea 2 de A-1');
    expect(salidas[1]!.pedido.pideConcepto).toBe(true);
  });

  it('dice qué falta en un descarte sin causa', () => {
    const [salida] = salidasPorCompletar({ descartes: [{ ...descarte, pideCausa: true }], costos: [], conceptos });
    expect(salida!.falta).toContain('por qué se descartó');
  });
});
