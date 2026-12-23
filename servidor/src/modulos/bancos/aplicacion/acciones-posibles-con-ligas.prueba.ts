import { describe, expect, it } from 'vitest';
import { accionesDeMovimiento, type HechosDeUnMovimiento } from './acciones-posibles.js';

const limpia = (cambios: Partial<HechosDeUnMovimiento> = {}): HechosDeUnMovimiento => ({
  tipo: 'credito',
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

describe('lo que otro módulo impide (QA-R)', () => {
  it('no ofrece lo impedido: tampoco anular, corregir ni marcar (que avisa como reclasificar)', () => {
    const nota = limpia({ claveDelConcepto: 'pago_a_proveedor', tipo: 'debito' });
    const todo = ['anular', 'corregir', 'desmarcar', 'eliminar', 'reclasificar'] as const;

    const ligada = accionesDeMovimiento({ ...nota, impedidos: todo });
    const citada = accionesDeMovimiento({ ...nota, impedidos: ['eliminar'] });
    const conCostos = accionesDeMovimiento({ ...limpia({ tipo: 'debito' }), impedidos: ['reclasificar'] });

    expect(Object.values(ligada).every((puede) => puede === false)).toBe(true);
    expect(citada).toEqual({ ...accionesDeMovimiento(nota), puedeEliminar: false });
    expect(conCostos).toMatchObject({ puedeMarcar: false, puedeAnular: true });
  });

  it('se corrige solo una nota suelta, vigente y fuera de la carga inicial', () => {
    expect(accionesDeMovimiento(limpia()).puedeCorregir).toBe(true);
    for (const cambios of [
      { anulado: true },
      { revertido: true },
      { esInverso: true },
      { esDeOtroModulo: true },
      { esDeTransferencia: true },
      { saldoInicial: true },
      { parteDeApertura: 'deposito_en_transito' as const },
      { tipo: 'cheque' as const },
    ]) {
      expect(accionesDeMovimiento(limpia(cambios)).puedeCorregir, JSON.stringify(cambios)).toBe(false);
    }
  });
});
