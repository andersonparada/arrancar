import { describe, expect, it } from 'vitest';
import { configuracionDeDeclaraciones } from './configuracion-de-declaraciones.js';

describe('configuración de las declaraciones', () => {
  it('el alcance parcial advierte que Bancos y Contabilidad sí muestran el pago', () => {
    const variable = configuracionDeDeclaraciones.find(
      ({ clave }) => clave === 'planilla.declaraciones.con_alcance_parcial',
    );

    expect(variable?.descripcion).toMatch(
      /Rige solo en Planilla: quien puede ver los movimientos del banco o las partidas y reportes contables ve ahí el pago al IGSS y a la SAT\.$/,
    );
  });
});
