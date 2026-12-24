import { describe, expect, it } from 'vitest';
import { resolverValor } from '../core/configuracion/aplicacion/resolucion.js';
import { configuracionDeCultivos } from './configuracion.js';

const origen = configuracionDeCultivos.find((v) => v.clave === 'cultivos.jornales.origen')!;

describe('origen de los jornales, mientras falte el costo real de Planilla', () => {
  it('solo se fija por instalación, como su fecha: no se lista entre lo editable', () => {
    const desde = configuracionDeCultivos.find((v) => v.clave === 'cultivos.jornales.origen_desde')!;

    expect(origen.niveles).toEqual(['instalacion']);
    expect(desde.niveles).toEqual(['instalacion']);
  });

  it('en la instalación de la demo rige «planilla»', () => {
    expect(resolverValor(origen, { instalacion: 'planilla' }).valor).toBe('planilla');
  });

  it('un «planilla» guardado en una empresa se ignora y rige «cultivos»', () => {
    const resuelto = resolverValor(origen, { empresa: 'planilla' });

    expect(resuelto).toEqual({ valor: 'cultivos', origen: 'predeterminado' });
  });
});
