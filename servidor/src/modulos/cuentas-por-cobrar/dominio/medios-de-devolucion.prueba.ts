import { describe, expect, it } from 'vitest';
import {
  exigirDatosDelMedio,
  exigirMedioDisponible,
  exigirQuienRecibe,
  type SituacionDeDevolucion,
} from './medios-de-devolucion.js';

const codigo = (nombre: string) => expect.objectContaining({ codigo: nombre });
const invalido = codigo('medio_de_devolucion_invalido');
const requiereTurno = codigo('devolucion_en_efectivo_requiere_turno');

const situacion = (cambios: Partial<SituacionDeDevolucion> = {}): SituacionDeDevolucion => ({
  bancosActivo: true,
  cajaEncendida: false,
  soloEfectivoPorDepositar: false,
  ...cambios,
});

describe('medios de una devolución', () => {
  it('con Bancos: cheque o nota; el efectivo solo de recibos directos por depositar', () => {
    expect(() => exigirMedioDisponible(undefined, situacion())).toThrow(invalido);
    expect(exigirMedioDisponible('cheque', situacion())).toBe('cheque');
    expect(() => exigirMedioDisponible('transferencia', situacion())).toThrow(invalido);
    expect(() => exigirMedioDisponible('efectivo', situacion())).toThrow(invalido);
    expect(exigirMedioDisponible('efectivo', situacion({ soloEfectivoPorDepositar: true }))).toBe('efectivo');
  });

  it('sin Bancos: efectivo, cheque, transferencia o tarjeta, sin notas de débito', () => {
    const sin = situacion({ bancosActivo: false });
    for (const medio of ['efectivo', 'cheque', 'transferencia', 'tarjeta'] as const) {
      expect(exigirMedioDisponible(medio, sin)).toBe(medio);
    }
    expect(() => exigirMedioDisponible('nota_de_debito', sin)).toThrow(invalido);
  });

  it('con la caja encendida, el efectivo que saldría de ella necesita un turno', () => {
    for (const bancosActivo of [true, false]) {
      const caja = situacion({ bancosActivo, cajaEncendida: true });
      expect(() => exigirMedioDisponible('efectivo', caja)).toThrow(requiereTurno);
      const guardado = { ...caja, soloEfectivoPorDepositar: true };
      expect(exigirMedioDisponible('efectivo', guardado)).toBe('efectivo');
    }
  });

  it('exige lo que el medio necesita y rechaza lo que no usa', () => {
    expect(() => exigirDatosDelMedio({ medio: 'cheque' }, true)).toThrow(invalido);
    expect(() => exigirDatosDelMedio({ medio: 'nota_de_debito' }, true)).toThrow(invalido);
    expect(() => exigirDatosDelMedio({ medio: 'cheque', chequeraId: 'x' }, true)).not.toThrow();
    expect(() => exigirDatosDelMedio({ medio: 'cheque', chequeraId: 'x', referencia: '1' }, true)).toThrow(invalido);
    expect(() => exigirDatosDelMedio({ medio: 'cheque', chequeraId: 'x' }, false)).toThrow(invalido);
    expect(() => exigirDatosDelMedio({ medio: 'transferencia' }, false)).toThrow(invalido);
    expect(() => exigirDatosDelMedio({ medio: 'efectivo' }, false)).not.toThrow();
    expect(() => exigirDatosDelMedio({ medio: 'efectivo', beneficiario: 'Ana' }, true)).toThrow(invalido);
  });

  it('pide quién recibe el dinero', () => {
    expect(exigirQuienRecibe(' Ana ')).toBe('Ana');
    expect(() => exigirQuienRecibe('  ')).toThrow(codigo('recibido_por_obligatorio'));
  });
});
