import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { DivisionDeCiclo, type DatosDeDivision } from './division-de-ciclo.js';
import { DivisionInvalida, DivisionYaAnulada } from './errores-de-divisiones.js';

const empresa = Identificador.desde<'Empresa'>('11111111-1111-4111-8111-111111111111');

const datos = (cambios: Partial<DatosDeDivision> = {}): DatosDeDivision => ({
  localidadId: 'loc',
  cicloDeOrigenId: 'origen',
  cicloNuevoId: 'nuevo',
  fecha: '2026-06-15',
  areaTrasladadaCentesimas: 400,
  areaDelOrigenCentesimas: 1000,
  renglones: [
    { rubroId: 'a', montoCentavos: 25_000 },
    { rubroId: 'b', montoCentavos: 12_500 },
  ],
  ...cambios,
});

describe('DivisionDeCiclo.registrar', () => {
  it('suma los renglones en el monto y nace vigente', () => {
    const division = DivisionDeCiclo.registrar(empresa, datos()).instantanea();

    expect(division.montoCentavos).toBe(37_500);
    expect(division.estado).toBe('vigente');
    expect(division.renglones).toHaveLength(2);
  });

  it('reparte el costo tardío si no se dice otra política, y guarda la que se pidió', () => {
    expect(DivisionDeCiclo.registrar(empresa, datos()).instantanea().politicaDeCostoTardio).toBe('repartir');
    const alOrigen = datos({ politicaDeCostoTardio: 'al_origen' });
    expect(DivisionDeCiclo.registrar(empresa, alOrigen).instantanea().politicaDeCostoTardio).toBe('al_origen');
  });

  it('acepta una división sin costo acumulado', () => {
    expect(DivisionDeCiclo.registrar(empresa, datos({ renglones: [] })).instantanea().montoCentavos).toBe(0);
  });

  it('rechaza un área que no es mayor que cero y menor que la del origen', () => {
    expect(() => DivisionDeCiclo.registrar(empresa, datos({ areaTrasladadaCentesimas: 0 }))).toThrow(DivisionInvalida);
    expect(() => DivisionDeCiclo.registrar(empresa, datos({ areaTrasladadaCentesimas: 1000 }))).toThrow(
      DivisionInvalida,
    );
  });

  it('rechaza renglones repetidos, en cero o una fecha mala', () => {
    const repetidos = [
      { rubroId: 'a', montoCentavos: 1 },
      { rubroId: 'a', montoCentavos: 2 },
    ];
    expect(() => DivisionDeCiclo.registrar(empresa, datos({ renglones: repetidos }))).toThrow(DivisionInvalida);
    expect(() =>
      DivisionDeCiclo.registrar(empresa, datos({ renglones: [{ rubroId: 'a', montoCentavos: 0 }] })),
    ).toThrow(DivisionInvalida);
    expect(() => DivisionDeCiclo.registrar(empresa, datos({ fecha: '2026-02-30' }))).toThrow(DivisionInvalida);
  });
});

describe('DivisionDeCiclo.anular', () => {
  it('anula con motivo y fecha, y no se anula dos veces', () => {
    const division = DivisionDeCiclo.registrar(empresa, datos());

    division.anular({ fecha: '2026-06-20', motivo: ' Me equivoqué ' });

    expect(division.instantanea()).toMatchObject({
      estado: 'anulada',
      anulacion: { fecha: '2026-06-20', motivo: 'Me equivoqué' },
    });
    expect(() => division.anular({ fecha: '2026-06-21', motivo: 'otra' })).toThrow(DivisionYaAnulada);
  });

  it('exige motivo y una fecha que no sea anterior a la división', () => {
    const division = DivisionDeCiclo.registrar(empresa, datos());

    expect(() => division.anular({ fecha: '2026-06-20', motivo: '  ' })).toThrow(DivisionInvalida);
    expect(() => division.anular({ fecha: '2026-06-01', motivo: 'x' })).toThrow(DivisionInvalida);
  });
});
