import { describe, expect, it } from 'vitest';
import { accionesDeCheque } from './acciones-de-cheque.js';
import { accionesDeMovimiento, type HechosDeUnMovimiento } from './acciones-posibles.js';

const cheque = (cambios: Partial<HechosDeUnMovimiento> = {}): HechosDeUnMovimiento => ({
  tipo: 'cheque',
  saldoInicial: false,
  parteDeApertura: null,
  esDeTransferencia: false,
  marcadoEnConciliacion: false,
  anulado: false,
  revertido: false,
  esInverso: false,
  esDeOtroModulo: false,
  claveDelConcepto: null,
  mesConciliado: false,
  cuentaConConciliaciones: false,
  ...cambios,
});

const CON_COSTOS = ['anular', 'blanquear', 'corregir', 'eliminar', 'reclasificar'] as const;

describe('cheques que otro módulo tiene ligados (QA-R2)', () => {
  it('con costos asignados no se anula, extravía, blanquea ni corrige; sigue imprimiéndose', () => {
    expect(accionesDeCheque('emitido', cheque({ impedidos: CON_COSTOS }))).toMatchObject({
      puedeAnular: false,
      puedeBlanquear: false,
      puedeCorregirCondiciones: false,
      puedeImprimir: true,
    });
    expect(accionesDeCheque('emitido', cheque({ impedidos: CON_COSTOS }), true)).toMatchObject({
      puedeAnular: false,
      puedeDeclararExtraviado: false,
      puedeReimprimir: true,
      puedePasarAOtroFormulario: true,
    });
  });

  it('con los costos ya anulados se anula, pero no se blanquea (borraría el movimiento)', () => {
    expect(accionesDeCheque('emitido', cheque({ impedidos: ['blanquear', 'eliminar'] }))).toMatchObject({
      puedeAnular: true,
      puedeBlanquear: false,
      puedeCorregirCondiciones: true,
    });
  });

  it('lo que generó otro módulo no corrige sus condiciones', () => {
    expect(accionesDeCheque('emitido', cheque({ esDeOtroModulo: true })).puedeCorregirCondiciones).toBe(false);
  });

  it('una nota de un mes ya conciliado no se corrige', () => {
    expect(accionesDeMovimiento(cheque({ tipo: 'debito', mesConciliado: true })).puedeCorregir).toBe(false);
  });
});
