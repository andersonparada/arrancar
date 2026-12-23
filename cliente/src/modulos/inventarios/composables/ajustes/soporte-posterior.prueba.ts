import { describe, expect, it } from 'vitest';
import type { LineaDeAjuste } from '../../servicios/ajustes.api';
import {
  admiteCompletarSoporte,
  avisoDeLaMarca,
  erroresDeSoporte,
  soporteDeLaLinea,
  soporteVacio,
} from './soporte-posterior';

const linea = (cambios: Partial<LineaDeAjuste> = {}) =>
  ({ conSoporte: false, soporteNumero: null, ...cambios }) as LineaDeAjuste;

describe('completar el soporte de un faltante', () => {
  it('solo un faltante sin soporte de un ajuste aprobado', () => {
    expect(admiteCompletarSoporte({ estado: 'aprobado' }, linea())).toBe(true);
    expect(admiteCompletarSoporte({ estado: 'por_aprobar' }, linea())).toBe(false);
    expect(admiteCompletarSoporte({ estado: 'anulado' }, linea())).toBe(false);
    expect(admiteCompletarSoporte({ estado: 'aprobado' }, linea({ conSoporte: true }))).toBe(false);
    expect(admiteCompletarSoporte({ estado: 'aprobado' }, linea({ conSoporte: null }))).toBe(false);
  });

  it('pide número y archivo', () => {
    expect(Object.keys(erroresDeSoporte(soporteVacio()))).toEqual(['soporteNumero', 'archivo']);
    const completo = { ...soporteDeLaLinea(linea({ soporteNumero: 'A-1' })), archivo: {} as File };
    expect(completo.numero).toBe('A-1');
    expect(erroresDeSoporte(completo)).toEqual({});
    const conArchivo = soporteDeLaLinea(linea({ soporteNumero: 'A-1', tieneArchivo: true }));
    expect(erroresDeSoporte(conArchivo)).toEqual({});
  });

  it('avisa de la marca según la causa, y solo si la línea está marcada', () => {
    for (const causa of ['perecedero_o_vencimiento', 'caso_fortuito', 'robo_o_hurto'] as const) {
      expect(avisoDeLaMarca({ requiereFactura: true, causa })).toContain('no quita la marca');
      expect(avisoDeLaMarca({ requiereFactura: false, causa })).toBeNull();
    }
    expect(avisoDeLaMarca({ requiereFactura: true, causa: 'sin_causa_exceptuada' })).toContain('se factura igual');
    expect(avisoDeLaMarca({ requiereFactura: false, causa: 'sin_causa_exceptuada' })).toBeNull();
  });
});
