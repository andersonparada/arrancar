import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DatosParaAnularVenta } from '../servicios/ventas.api';
import { referenciaDeAceptacion } from './aceptacion-de-devolucion';
import {
  aceptacionDeLaVenta,
  destinoDeLosPagos,
  devolucionEscrita,
  razonParaNoAnularLaVenta,
} from './anulacion-de-venta';

const datos: DatosParaAnularVenta = {
  delPasado: true,
  faltaPermiso: false,
  necesitaTurno: true,
  cajaEncendida: true,
  turnoId: 't1',
  responsable: { id: 'u2', nombre: 'Ana' },
  esDirecta: false,
  pideReferencia: false,
  devuelveCheque: false,
  conBancos: false,
  pagos: [
    {
      pagoId: 'p2',
      esCheque: false,
      referencia: null,
      bancoDelCheque: null,
      medioId: 'm2',
      medio: 'Tarjeta',
      esEfectivo: false,
      monto: '5.00',
      destino: 'se_devuelve',
    },
    {
      pagoId: 'p1',
      esCheque: false,
      referencia: null,
      bancoDelCheque: null,
      medioId: 'm1',
      medio: 'Efectivo',
      esEfectivo: true,
      monto: '10.00',
      destino: 'se_devuelve',
    },
    {
      pagoId: 'p1',
      esCheque: false,
      referencia: null,
      bancoDelCheque: null,
      medioId: 'm1',
      medio: 'Efectivo',
      esEfectivo: true,
      monto: '1.00',
      destino: 'deja_de_contar',
    },
  ],
};

describe('antes de anular una venta', () => {
  beforeEach(() => setActivePinia(createPinia()));
  it('dice si falta el permiso o el turno, y si hay que encender la caja', () => {
    expect(razonParaNoAnularLaVenta(datos)).toBeNull();
    expect(razonParaNoAnularLaVenta({ ...datos, faltaPermiso: true })).toContain('permiso especial');
    expect(razonParaNoAnularLaVenta({ ...datos, turnoId: null })).toContain('Abra un turno');
    expect(razonParaNoAnularLaVenta({ ...datos, turnoId: null, cajaEncendida: false })).toContain('Encienda');
  });

  it('dice qué pasa con cada pago y avisa del cheque', () => {
    expect(destinoDeLosPagos(datos)).toHaveLength(3);
    expect(destinoDeLosPagos({ ...datos, devuelveCheque: true }).at(-1)).toContain('mismo cheque');
  });

  it('firma solo lo que sale del turno de otra persona, con los medios ordenados', () => {
    const pedida = aceptacionDeLaVenta(datos, { id: 'v1', cajaId: 'c1' })!;
    expect(referenciaDeAceptacion(pedida)).toBe('t1|v1|m1:1000,m2:500');
    expect(aceptacionDeLaVenta({ ...datos, responsable: null }, { id: 'v1', cajaId: 'c1' })).toBeNull();
  });
});

describe('lo que se manda de la devolución al anular', () => {
  const escrito = { referencia: ' V-1 ', recibio: 'N'.repeat(150), partes: [] };

  it('con caja de turnos no viaja quién recibió: su campo no se muestra', () => {
    expect(Object.keys(devolucionEscrita({ ...escrito, sinCaja: false }))).toEqual(['referencia']);
  });

  it('en la venta sin caja viaja solo si algo se devolvió', () => {
    const conDinero = devolucionEscrita({
      ...escrito,
      sinCaja: true,
      partes: [{ pagoId: 'p', devueltoCon: 'efectivo' }],
    });
    expect(Object.keys(conDinero)).toEqual(['referencia', 'recibio', 'partes']);
    const sinCobro = devolucionEscrita({
      ...escrito,
      sinCaja: true,
      partes: [{ pagoId: 'p', devueltoCon: 'no_se_cobro' }],
    });
    expect(Object.keys(sinCobro)).toEqual(['referencia', 'partes']);
  });
});
