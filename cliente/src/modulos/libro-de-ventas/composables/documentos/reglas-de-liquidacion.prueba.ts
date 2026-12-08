import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { fichaDeDocumento } from './documentos.soporte';
import { datosDeAnulacion, edicionDeAnulacionAbierta } from './reglas-de-baja-de-documento';
import {
  detallesDeAnulacionPendiente,
  detallesDeLiquidaciones,
  puedeReflejarAnulacion,
  recibioDeContado,
} from './reglas-de-liquidacion';
import type { LiquidacionDeVenta } from '../../servicios/liquidaciones.tipos';

beforeEach(() => setActivePinia(createPinia()));

const fila = (cambios: Partial<LiquidacionDeVenta>): LiquidacionDeVenta => ({
  id: 'x',
  momento: 'registro',
  clase: 'valores_por_depositar',
  monto: '1120.00',
  cuentaBancariaId: null,
  referencia: null,
  motivoSinContraprestacion: null,
  motivo: null,
  ...cambios,
});

describe('reflejar la anulación de la SAT', () => {
  it('se ofrece solo en un documento vigente cuyo módulo de destino está desactivado', () => {
    const conDestino = fichaDeDocumento({ destino: 'cuentas-por-cobrar' });
    const apagado = () => false;
    const activo = () => true;

    expect(puedeReflejarAnulacion(conDestino, apagado)).toBe(true);
    expect(puedeReflejarAnulacion(conDestino, activo)).toBe(false);
    expect(puedeReflejarAnulacion(fichaDeDocumento({ destino: null }), apagado)).toBe(false);
    expect(puedeReflejarAnulacion({ ...conDestino, estado: 'anulado' }, apagado)).toBe(false);
  });

  it('muestra la anulación pendiente en el destino solo si la hay', () => {
    expect(detallesDeAnulacionPendiente(fichaDeDocumento())).toEqual([]);
    const pendiente = fichaDeDocumento({ anulacionPendienteEnDestinoEn: '2026-11-20T10:00:00.000Z' });
    expect(detallesDeAnulacionPendiente(pendiente)[0]?.etiqueta).toBe('Anulación pendiente en el destino');
  });
});

describe('liquidaciones en la ficha', () => {
  it('las lista con su nombre, y marca las de la anulación', () => {
    const ficha = fichaDeDocumento({
      liquidaciones: [fila({}), fila({ momento: 'anulacion', clase: 'devuelto_valores_por_depositar' })],
    });

    expect(detallesDeLiquidaciones(ficha).map((d) => d.etiqueta)).toEqual([
      'Efectivo o cheques por depositar',
      'Devuelto de efectivo o cheques por depositar (al anular)',
    ]);
  });

  it('pregunta qué hacer con el dinero solo si se cobró de contado y sigue vigente', () => {
    expect(recibioDeContado(fichaDeDocumento({ liquidaciones: [fila({})] }))).toBe(true);
    expect(recibioDeContado(fichaDeDocumento({ liquidaciones: [fila({ clase: 'compensacion' })] }))).toBe(false);
    expect(recibioDeContado(fichaDeDocumento({ liquidaciones: [fila({})], estado: 'anulado' }))).toBe(false);
  });

  it('la anulación manda la elección del dinero solo si la hizo', () => {
    const edicion = {
      ...edicionDeAnulacionAbierta('2026-11-10', '2026-11-20'),
      causa: 'error_de_captura' as const,
      motivo: 'Mal',
    };

    expect(datosDeAnulacion(edicion)).toEqual({ causa: 'error_de_captura', motivo: 'Mal' });
    expect(datosDeAnulacion({ ...edicion, destinoDelDinero: 'devolver' })).toEqual({
      causa: 'error_de_captura',
      motivo: 'Mal',
      liquidacion: { destinoDelDinero: 'devolver' },
    });
  });
});
