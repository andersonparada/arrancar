import { describe, expect, it } from 'vitest';
import { resolverValor } from '../core/configuracion/aplicacion/resolucion.js';
import { configuracionDeCultivos } from './configuracion.js';

const origen = configuracionDeCultivos.find((v) => v.clave === 'cultivos.jornales.origen')!;

describe('origen de los jornales (PL-11c)', () => {
  const desde = configuracionDeCultivos.find((v) => v.clave === 'cultivos.jornales.origen_desde')!;

  it('se fija por empresa, con motivo, y solo se ofrece con Planilla', () => {
    for (const variable of [origen, desde]) {
      expect(variable).toMatchObject({ niveles: ['empresa'], auditada: true, requiereModulo: 'planilla' });
    }
  });

  it('rige lo de la empresa y lo que hubiera por instalación ya no cuenta', () => {
    expect(resolverValor(origen, { empresa: 'planilla' }).valor).toBe('planilla');
    expect(resolverValor(origen, { instalacion: 'planilla' })).toEqual({ valor: 'cultivos', origen: 'predeterminado' });
  });
});
