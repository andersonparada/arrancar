import { describe, expect, it } from 'vitest';
import { resolverValor } from '../core/configuracion/aplicacion/resolucion.js';
import { configuracionDeCultivos } from './configuracion.js';

const origen = configuracionDeCultivos.find((v) => v.clave === 'cultivos.jornales.origen')!;

describe('origen de los jornales, mientras no exista el enlace con Planilla', () => {
  it('no admite ningún nivel: no se lista entre lo editable ni se puede fijar', () => {
    expect(origen.niveles).toEqual([]);
  });

  it('un «planilla» ya guardado se lee sin error y rige «cultivos»', () => {
    const resuelto = resolverValor(origen, { empresa: 'planilla' });

    expect(resuelto).toEqual({ valor: 'cultivos', origen: 'predeterminado' });
  });
});
