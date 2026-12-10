import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { avisosDeLabor } from './avisos-de-labor.js';
import { exigirFechaDeLabor, mediosDe, textoDeMedios, type DatosDeLabor } from './datos-de-labor.js';
import { Labor } from './labor.js';

const contexto = { empresaId: Identificador.nuevo<'Empresa'>(), anio: 2026, numero: 1 };

const datos = (cambios: Partial<DatosDeLabor> = {}): DatosDeLabor => ({
  cicloId: 'ciclo',
  localidadId: 'localidad',
  parcelaId: null,
  fecha: '2026-05-10',
  tipoDeLaborId: 'tipo',
  rubroId: 'rubro',
  medios: 10,
  mediosConIgss: 0,
  tarifaCentavos: 10000,
  bonificacionCentavos: 822,
  factorDePrestaciones: 3055,
  factorDeCuotasPatronales: 1267,
  trabajadores: [],
  maquina: null,
  areaTrabajadaCentesimas: null,
  observaciones: null,
  ...cambios,
});

describe('jornales en medios', () => {
  it('lee los medios jornales y los escribe de vuelta', () => {
    expect(mediosDe('2.5', 'Jornales')).toBe(5);
    expect(mediosDe('0', 'Jornales')).toBe(0);
    expect(textoDeMedios(5)).toBe('2.50');
  });

  it.each(['2.25', '0.3', '-1', 'abc'])('rechaza %s', (texto) => {
    expect(() => mediosDe(texto, 'Jornales')).toThrow(/medios jornales/);
  });
});

describe('fecha de la labor', () => {
  const limites = { hoy: '2026-06-01', siembraPlaneada: '2026-05-01' };

  it('admite la preparación hasta 120 días antes de la siembra planeada', () => {
    expect(() => exigirFechaDeLabor('2026-01-01', limites)).not.toThrow();
    expect(() => exigirFechaDeLabor('2025-12-31', limites)).toThrow(/120 días/);
  });

  it('no admite una fecha futura ni una que no existe', () => {
    expect(() => exigirFechaDeLabor('2026-06-02', limites)).toThrow(/futura/);
    expect(() => exigirFechaDeLabor('2026-02-30', limites)).toThrow(/no es válida/);
  });
});

describe('registrar una labor', () => {
  it('calcula el costo y la carga sobre la base sin bonificación', () => {
    const labor = Labor.registrar(contexto, datos({ mediosConIgss: 4 }));

    expect(labor.instantanea().costo).toEqual({
      costoCentavos: 50000,
      prestacionesCentavos: 14019,
      cuotasPatronalesCentavos: 2326,
    });
    expect(labor.totalCentavos).toBe(66345);
  });

  it('sin jornales no hay costo ni tarifa', () => {
    const labor = Labor.registrar(contexto, datos({ medios: 0, tarifaCentavos: null }));

    expect(labor.totalCentavos).toBe(0);
  });

  it('la bonificación no pasa de la tarifa', () => {
    const labor = Labor.registrar(contexto, datos({ tarifaCentavos: 500, bonificacionCentavos: 822 }));

    expect(labor.instantanea().bonificacionCentavos).toBe(500);
    expect(labor.instantanea().costo.prestacionesCentavos).toBe(0);
  });

  it('con jornales hace falta la tarifa y no puede ser negativa', () => {
    expect(() => Labor.registrar(contexto, datos({ tarifaCentavos: null }))).toThrow(/tarifa/);
    expect(() => Labor.registrar(contexto, datos({ tarifaCentavos: -1 }))).toThrow(/negativa/);
  });

  it('los jornales en el IGSS no pasan de los de la labor', () => {
    expect(() => Labor.registrar(contexto, datos({ mediosConIgss: 11 }))).toThrow(/IGSS/);
  });

  it('el costo no puede desbordar el dinero de la base', () => {
    expect(() => Labor.registrar(contexto, datos({ medios: 20000, tarifaCentavos: 99_999_999_999 }))).toThrow(
      /demasiado grande/,
    );
  });

  it('el detalle suma los jornales y los afiliados de la labor, y reparte el costo exacto', () => {
    const trabajadores = [
      { jornaleroId: null, nombre: 'Ana', dpi: null, medios: 3, afiliado: true },
      { jornaleroId: null, nombre: 'Luis', dpi: null, medios: 7, afiliado: false },
    ];

    const labor = Labor.registrar(contexto, datos({ mediosConIgss: 3, trabajadores }));
    const detalle = labor.instantanea().trabajadores;

    expect(detalle.reduce((suma, t) => suma + t.costoCentavos, 0)).toBe(50000);
    expect(detalle[0]?.cuotasPatronalesCentavos).toBeGreaterThan(0);
    expect(detalle[1]?.cuotasPatronalesCentavos).toBe(0);
    expect(detalle[0]?.factorAplicado).toBe(4322);
    expect(detalle[1]?.factorAplicado).toBe(3055);
  });

  it('un detalle que no suma los jornales de la labor se rechaza', () => {
    const trabajadores = [{ jornaleroId: null, nombre: 'Ana', dpi: null, medios: 3, afiliado: false }];

    expect(() => Labor.registrar(contexto, datos({ trabajadores }))).toThrow(/no suman/);
  });

  it('un detalle cuyos afiliados no cuadran con los jornales en el IGSS se rechaza', () => {
    const trabajadores = [{ jornaleroId: null, nombre: 'Ana', dpi: null, medios: 10, afiliado: true }];

    expect(() => Labor.registrar(contexto, datos({ mediosConIgss: 4, trabajadores }))).toThrow(/afiliados/);
  });

  it('la máquina y el área van con valores positivos', () => {
    const maquina = { activoFijoId: 'a', horasCentesimas: 0 };

    expect(() => Labor.registrar(contexto, datos({ maquina }))).toThrow(/horas/);
    expect(() => Labor.registrar(contexto, datos({ areaTrabajadaCentesimas: 0 }))).toThrow(/área/);
  });
});

describe('anular una labor', () => {
  it('pasa a anulada con su fecha y su motivo, y no se anula dos veces', () => {
    const labor = Labor.registrar(contexto, datos());

    labor.anular({ fecha: '2026-05-12', motivo: '  Se anotó dos veces  ' });

    expect(labor.instantanea().estado).toBe('anulada');
    expect(labor.instantanea().anulacion).toEqual({ fecha: '2026-05-12', motivo: 'Se anotó dos veces' });
    expect(() => labor.anular({ fecha: '2026-05-12', motivo: 'otra vez' })).toThrow(/ya está anulada/);
  });

  it('pide motivo y una fecha que no sea anterior a la labor', () => {
    const labor = Labor.registrar(contexto, datos());

    expect(() => labor.anular({ fecha: '2026-05-12', motivo: '  ' })).toThrow(/motivo/);
    expect(() => labor.anular({ fecha: '2026-05-01', motivo: 'error' })).toThrow(/anterior/);
  });
});

describe('avisos de la labor', () => {
  const base = {
    medios: 10,
    mediosConIgss: 10,
    factorDePrestaciones: 3055,
    baseCentavos: 9178,
    salarioMinimoCentavos: null,
  };

  it('sin jornales no hay nada que avisar', () => {
    expect(avisosDeLabor({ ...base, medios: 0, mediosConIgss: 0 })).toEqual([]);
  });

  it('avisa de los jornales sin IGSS, de las prestaciones en cero y del salario mínimo', () => {
    const codigos = avisosDeLabor({
      ...base,
      mediosConIgss: 4,
      factorDePrestaciones: 0,
      salarioMinimoCentavos: 10000,
    }).map((aviso) => aviso.codigo);

    expect(codigos).toEqual(['jornales_sin_igss', 'sin_prestaciones', 'base_menor_al_minimo', 'libro_de_salarios']);
  });

  it('con todos en el IGSS, prestaciones y buen salario solo queda el recordatorio del libro de salarios', () => {
    expect(avisosDeLabor(base).map((aviso) => aviso.codigo)).toEqual(['libro_de_salarios']);
  });
});
