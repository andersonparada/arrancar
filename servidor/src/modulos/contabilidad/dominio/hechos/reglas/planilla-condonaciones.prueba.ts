import { describe, expect, it } from 'vitest';
import { ReglaDeCondonacionDePlanillaAnulada } from './planilla-condonaciones.js';
import { evento } from './pruebas-de-reglas.soporte.js';

describe('condonación anulada que esperaba al contador (§37.29, 10)', () => {
  it('conserva su fecha y anota en el pendiente cuándo se anuló', () => {
    const plan = new ReglaDeCondonacionDePlanillaAnulada().planear(
      evento('planilla.condonacion_anulada', { empresaId: 'e', condonacionId: 'c-1', fecha: '2026-07-09' }),
    );

    expect(plan).toEqual({
      tipo: 'sin_partida',
      fechaDelHecho: '2026-07-09',
      resuelve: {
        nombre: 'planilla.condonacion_registrada',
        llave: 'condonacionId',
        valor: 'c-1',
        nota: 'Condonación anulada el 09/07/2026',
      },
    });
  });
});
