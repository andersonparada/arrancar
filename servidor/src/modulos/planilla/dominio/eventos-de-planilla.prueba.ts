import { describe, expect, it } from 'vitest';
import { lineasDelEvento, type LineaParaElEvento } from './eventos-de-planilla.js';

const linea = (cambios: Partial<LineaParaElEvento>): LineaParaElEvento => ({
  trabajadorId: 't1',
  conceptoId: 'jornal',
  tipo: 'ingreso',
  naturaleza: 'salario_ordinario',
  destino: 'produccion',
  localidadId: 'loc',
  monto: 10_000,
  ...cambios,
});

describe('lineasDelEvento', () => {
  it('agrega por concepto, destino y localidad sin llevar al trabajador', () => {
    const lineas = lineasDelEvento([linea({}), linea({ trabajadorId: 't2', monto: 5_050 })]);

    expect(lineas).toHaveLength(1);
    expect(lineas[0]).toMatchObject({ montoCentavos: 15_050, trabajadorId: null });
  });

  it('separa por destino y por localidad', () => {
    const lineas = lineasDelEvento([linea({}), linea({ destino: 'administracion' }), linea({ localidadId: 'otra' })]);

    expect(lineas).toHaveLength(3);
  });

  it('las provisiones y lo que cancela una provisión llevan al trabajador', () => {
    const lineas = lineasDelEvento([
      linea({ tipo: 'provision', naturaleza: 'provision_aguinaldo', conceptoId: 'prov' }),
      linea({ tipo: 'provision', naturaleza: 'provision_aguinaldo', conceptoId: 'prov', trabajadorId: 't2' }),
      linea({ naturaleza: 'aguinaldo', conceptoId: 'agui' }),
    ]);

    expect(lineas.map(({ trabajadorId }) => trabajadorId).sort()).toEqual(['t1', 't1', 't2']);
  });

  it('no informa las líneas en cero', () => {
    expect(lineasDelEvento([linea({ monto: 0 })])).toEqual([]);
  });
});
