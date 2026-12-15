import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Pago, Retiro } from '../../servicios/pagos.tipos';
import {
  detallesDeLaFichaDePago,
  detallesDeLaFichaDeRetiro,
  detallesDeLaTarjetaDePago,
  masRecientesPrimero,
  numeroDelPago,
} from './detalles-de-pago';

beforeEach(() => setActivePinia(createPinia()));

const pago = (extra: Partial<Pago> = {}): Pago =>
  ({
    numero: 3,
    anio: 2026,
    forma: 'transferencia',
    fecha: '2026-12-10',
    monto: '300.00',
    pagador: null,
    estado: 'vigente',
    recibos: [{ vigente: true }, { vigente: false }, { vigente: true }],
    ...extra,
  }) as Pago;

describe('detalles del pago', () => {
  it('cuenta solo los recibos vigentes y no muestra el total sin permiso', () => {
    const detalles = detallesDeLaTarjetaDePago(pago());
    expect(detalles.find((d) => d.etiqueta === 'Personas')?.valor).toBe('2');
    expect(detalles.some((d) => d.etiqueta === 'Total')).toBe(true);
    expect(detallesDeLaTarjetaDePago(pago({ monto: null })).some((d) => d.etiqueta === 'Total')).toBe(false);
    expect(numeroDelPago(pago())).toBe('3-2026');
  });

  it('un pago anulado dice el motivo', () => {
    const detalles = detallesDeLaFichaDePago(
      pago({ estado: 'anulado', motivoDeAnulacion: 'Error', fechaDeAnulacion: '2026-12-11' }),
    );
    expect(detalles.some((d) => d.valor === 'Error')).toBe(true);
  });
});

describe('detalles del retiro', () => {
  const retiro = (extra: Partial<Retiro> = {}): Retiro =>
    ({
      forma: 'cheque',
      custodio: 'Ana',
      fecha: '2026-12-10',
      monto: '500.00',
      estado: 'liquidado',
      repartido: '400.00',
      disponible: '0.00',
      sobrante: '90.00',
      faltante: '10.00',
      destinoDelFaltante: 'perdida',
      motivoDeFaltante: 'Se perdió',
      motivoDeAnulacion: null,
      ...extra,
    }) as Retiro;

  it('un retiro liquidado dice lo devuelto, lo que faltó y su destino', () => {
    const etiquetas = detallesDeLaFichaDeRetiro(retiro()).map((d) => d.etiqueta);
    expect(etiquetas).toEqual(
      expect.arrayContaining(['Se devolvió', 'Faltó', 'Destino del faltante', 'Motivo del faltante']),
    );
  });

  it('uno abierto dice cuánto queda por repartir', () => {
    const etiquetas = detallesDeLaFichaDeRetiro(retiro({ estado: 'abierto', disponible: '100.00' })).map(
      (d) => d.etiqueta,
    );
    expect(etiquetas).toContain('Por repartir');
    expect(etiquetas).not.toContain('Faltó');
  });
});

describe('masRecientesPrimero', () => {
  it('ordena por fecha y número', () => {
    const lista = [
      { fecha: '2026-12-01', numero: 1 },
      { fecha: '2026-12-05', numero: 2 },
      { fecha: '2026-12-05', numero: 3 },
    ];
    expect(masRecientesPrimero(lista).map((r) => r.numero)).toEqual([3, 2, 1]);
  });
});
