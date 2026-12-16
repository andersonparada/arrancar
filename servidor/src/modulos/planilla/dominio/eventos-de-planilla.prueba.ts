import { describe, expect, it } from 'vitest';
import { lineasDelEvento, type LineaParaElEvento, type OpcionesDeLasLineas } from './eventos-de-planilla.js';

const linea = (cambios: Partial<LineaParaElEvento>): LineaParaElEvento => ({
  trabajadorId: 't1',
  terceroId: 'ter1',
  relacionId: 'r1',
  cotizaIgss: true,
  conceptoId: 'jornal',
  tipo: 'ingreso',
  naturaleza: 'salario_ordinario',
  destino: 'produccion',
  localidadId: 'loc',
  monto: 10_000,
  ...cambios,
});

const PORTRABAJADOR: OpcionesDeLasLineas = { detalleDeProvisiones: 'por_trabajador', cargos: new Map() };

describe('lineasDelEvento', () => {
  it('agrega por concepto, destino y localidad sin llevar al trabajador', () => {
    const lineas = lineasDelEvento([linea({}), linea({ trabajadorId: 't2', monto: 5_050 })], PORTRABAJADOR);

    expect(lineas).toHaveLength(1);
    expect(lineas[0]).toMatchObject({ montoCentavos: 15_050, trabajadorId: null, terceroId: null, relacionId: null });
  });

  it('separa por destino, por localidad y por si cotiza al IGSS (A10)', () => {
    const lineas = lineasDelEvento(
      [linea({}), linea({ destino: 'administracion' }), linea({ localidadId: 'otra' }), linea({ cotizaIgss: false })],
      PORTRABAJADOR,
    );

    expect(lineas).toHaveLength(4);
  });

  it('las provisiones y lo que cancela una provisión llevan a la persona con el detalle por trabajador', () => {
    const lineas = lineasDelEvento(
      [
        linea({ tipo: 'provision', naturaleza: 'provision_aguinaldo', conceptoId: 'prov' }),
        linea({
          tipo: 'provision',
          naturaleza: 'provision_aguinaldo',
          conceptoId: 'prov',
          relacionId: 'r2',
          trabajadorId: 't2',
        }),
        linea({ naturaleza: 'aguinaldo', conceptoId: 'agui' }),
      ],
      PORTRABAJADOR,
    );

    expect(lineas.map(({ trabajadorId }) => trabajadorId).sort()).toEqual(['t1', 't1', 't2']);
    expect(lineas.every(({ terceroId }) => terceroId !== null)).toBe(true);
  });

  it('con el detalle por rol no manda a la persona y suma las provisiones', () => {
    const lineas = lineasDelEvento(
      [
        linea({ tipo: 'provision', naturaleza: 'provision_aguinaldo', conceptoId: 'prov' }),
        linea({
          tipo: 'provision',
          naturaleza: 'provision_aguinaldo',
          conceptoId: 'prov',
          relacionId: 'r2',
          trabajadorId: 't2',
        }),
      ],
      { detalleDeProvisiones: 'por_rol', cargos: new Map() },
    );

    expect(lineas).toHaveLength(1);
    expect(lineas[0]).toMatchObject({ montoCentavos: 20_000, trabajadorId: null, relacionId: null, terceroId: null });
  });

  it('lo que cancela una provisión informa lo cargado contra ella y el exceso', () => {
    const cargos = new Map([[0, { contraProvisionCentavos: 6_000, excesoCentavos: 4_000 }]]);
    const lineas = lineasDelEvento([linea({ naturaleza: 'aguinaldo', conceptoId: 'agui' })], {
      detalleDeProvisiones: 'por_rol',
      cargos,
    });

    expect(lineas[0]).toMatchObject({ montoCentavos: 10_000, contraProvisionCentavos: 6_000, excesoCentavos: 4_000 });
  });

  it('el anticipo descontado lleva al trabajador aunque las provisiones vayan por rol', () => {
    const lineas = lineasDelEvento([linea({ tipo: 'descuento', naturaleza: 'anticipo', conceptoId: 'ant' })], {
      detalleDeProvisiones: 'por_rol',
      cargos: new Map(),
    });

    expect(lineas[0]).toMatchObject({ terceroId: 'ter1', trabajadorId: 't1' });
  });

  it('no informa las líneas en cero', () => {
    expect(lineasDelEvento([linea({ monto: 0 })], PORTRABAJADOR)).toEqual([]);
  });
});
