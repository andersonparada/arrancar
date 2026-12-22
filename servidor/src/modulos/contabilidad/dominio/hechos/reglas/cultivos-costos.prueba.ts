import { describe, expect, it } from 'vitest';
import type { ContextoDeReglas } from '../plan-de-hecho.js';
import { ReglaDeAsignacionAnulada, ReglaDeCostoAsignado } from './cultivos-asignaciones.js';
import { ReglaDeCargoDeDepreciacionAnulado, ReglaDeDepreciacionCargada } from './cultivos-depreciacion.js';
import { ReglaDeJornalesAnulados, ReglaDeJornalesDevengados } from './cultivos-jornales.js';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';

const base = {
  empresaId: 'e',
  localidadId: 'loc-1',
  cicloId: 'ciclo-1',
  cultivoId: 'maiz',
  claseDeCiclo: 'anual',
  fecha: '2026-05-10',
};

const contexto = (cambios: Partial<ContextoDeReglas> = {}): ContextoDeReglas => ({
  fechaDeInicio: '2026-01-01',
  aperturaArmadaEn: null,
  ejerciciosCerrados: new Set<number>(),
  comisionesConFactura: 'por_libro_de_compras',
  ...cambios,
});

describe('jornales de Cultivos (§9.3)', () => {
  const labor = {
    ...base,
    laborId: 'labor-1',
    montoCentavos: 100_000,
    jornalesSinIgssCentavos: 40_000,
    prestacionesCentavos: 30_000,
    cuotasPatronalesCentavos: 12_670,
    cargaLaboralCentavos: 42_670,
  };
  const devengar = (cambios: object = {}) =>
    new ReglaDeJornalesDevengados().planear(evento('cultivos.jornales_devengados', { ...labor, ...cambios }));

  it('el costo va a en proceso y se acredita a los jornales, las prestaciones y las cuotas patronales por separado', () => {
    const plan = devengar();

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cultivos_en_proceso', llave: 'maiz', localidadId: 'loc-1', debe: 142_670 },
      { rol: 'jornales_por_pagar', haber: 100_000 },
      { rol: 'prestaciones_por_pagar', haber: 30_000 },
      { rol: 'cuotas_patronales_por_pagar', haber: 12_670 },
    ]);
  });

  it('el jornal sin IGSS no cambia la partida: solo se informa', () => {
    const con = lineasDe(devengar({ jornalesSinIgssCentavos: 0 }));
    const sin = lineasDe(devengar({ jornalesSinIgssCentavos: 100_000 }));

    expect(sin).toEqual(con);
  });

  it('un ciclo de formación capitaliza en plantaciones en formación', () => {
    expect(lineasDe(devengar({ claseDeCiclo: 'formacion' }))[0]).toMatchObject({ rol: 'plantaciones_en_formacion' });
  });

  it('sin monto no hay partida, y anular la labor reversa su partida con la fecha de la anulación', () => {
    expect(devengar({ montoCentavos: 0, prestacionesCentavos: 0, cuotasPatronalesCentavos: 0 }).tipo).toBe(
      'sin_partida',
    );
    const plan = new ReglaDeJornalesAnulados().planear(
      evento('cultivos.jornales_anulados', { ...labor, fecha: '2026-05-20' }),
    );

    expect(plan).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: '2026-05-20',
        origen: { modulo: 'cultivos.labores', documentoId: 'labor-1' },
        cancelacion: { forma: 'reversar' },
      },
    });
  });
});

describe('depreciación cargada (§9.3)', () => {
  const cargo = {
    ...base,
    cargoId: 'cargo-1',
    activoFijoId: 'activo-1',
    claseDeActivoId: 'clase-tractores',
    aBolsa: false,
    montoCentavos: 25_000,
  };

  it('el cargo a un ciclo va a en proceso y el Haber lleva la clase del activo y la localidad', () => {
    const plan = new ReglaDeDepreciacionCargada().planear(evento('cultivos.depreciacion_cargada', cargo));

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cultivos_en_proceso', llave: 'maiz', debe: 25_000 },
      { rol: 'gasto_de_depreciacion', llave: 'clase-tractores', localidadId: 'loc-1', haber: 25_000 },
    ]);
  });

  it('el cargo a la bolsa va a costos agrícolas por distribuir de la localidad', () => {
    const plan = new ReglaDeDepreciacionCargada().planear(
      evento('cultivos.depreciacion_cargada', {
        ...cargo,
        aBolsa: true,
        cicloId: null,
        cultivoId: null,
        claseDeCiclo: null,
      }),
    );

    expect(lineasDe(plan)[0]).toMatchObject({ rol: 'costos_agricolas_por_distribuir', llave: 'loc-1', debe: 25_000 });
  });

  it('la anulación por reapertura lleva la fecha del cargo que trae el evento, no la de hoy', () => {
    const plan = new ReglaDeCargoDeDepreciacionAnulado().planear(
      evento('cultivos.cargo_de_depreciacion_anulado', { ...cargo, fecha: '2026-03-31' }),
    );

    expect(plan).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: { fechaDelHecho: '2026-03-31', origen: { modulo: 'cultivos.cargos-por-depreciacion' } },
    });
  });
});

describe('costo asignado a un ciclo (§9.3)', () => {
  const asignacion = {
    ...base,
    asignacionId: 'asig-1',
    origen: 'linea_de_compra',
    conceptoDeGastoId: 'concepto-fert',
    conceptoBancarioId: null,
    fechaDelOrigen: '2026-05-08',
    aBolsa: false,
    montoCentavos: 112_000,
    baseCentavos: 100_000,
    ivaNoAcreditableCentavos: 12_000,
  };
  const asignar = (cambios: object = {}, ctx: Partial<ContextoDeReglas> = {}) =>
    new ReglaDeCostoAsignado().planear(evento('cultivos.costo_asignado', { ...asignacion, ...cambios }), contexto(ctx));

  it('parte la base al gasto del concepto y el IVA no acreditable a su rol', () => {
    const plan = asignar();

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cultivos_en_proceso', llave: 'maiz', debe: 112_000 },
      { rol: 'gasto_por_concepto', llave: 'concepto-fert', haber: 100_000 },
      { rol: 'iva_no_acreditable', haber: 12_000, alternativa: { rol: 'gasto_por_concepto', llave: 'concepto-fert' } },
    ]);
  });

  it('un movimiento de Bancos abona el concepto bancario, y a la bolsa va a costos por distribuir', () => {
    const plan = asignar({
      origen: 'movimiento_bancario',
      conceptoDeGastoId: null,
      conceptoBancarioId: 'concepto-b',
      aBolsa: true,
      cicloId: null,
      cultivoId: null,
      claseDeCiclo: null,
      baseCentavos: 112_000,
      ivaNoAcreditableCentavos: 0,
    });

    expect(lineasDe(plan)[0]).toMatchObject({ rol: 'costos_agricolas_por_distribuir', llave: 'loc-1' });
    expect(lineasDe(plan)[1]).toMatchObject({ rol: 'concepto_bancario', llave: 'concepto-b', haber: 112_000 });
  });

  const delBanco = {
    origen: 'movimiento_bancario',
    conceptoDeGastoId: null,
    conceptoBancarioId: 'concepto-b',
    baseCentavos: 112_000,
    ivaNoAcreditableCentavos: 0,
  };
  const haberDe = (plan: ReturnType<typeof asignar>) => lineasDe(plan).filter((linea) => linea.haber > 0);

  describe('ejercicio de la partida original', () => {
    it('emitida antes del inicio y contabilizada en el inicio: al gasto y al IVA (abono comprado antes de empezar)', () => {
      const plan = asignar({ fechaDelOrigen: '2025-12-20' });

      expect(haberDe(plan)).toMatchObject([
        { rol: 'gasto_por_concepto', haber: 100_000 },
        { rol: 'iva_no_acreditable', haber: 12_000 },
      ]);
    });

    it('partida del año anterior sin cerrar: todo a otros ingresos', () => {
      const plan = asignar({ fechaDelOrigen: '2025-12-20' }, { fechaDeInicio: '2025-01-01' });

      expect(haberDe(plan)).toMatchObject([{ rol: 'otros_ingresos', haber: 112_000 }]);
    });

    it('partida en un ejercicio cerrado: todo a otros ingresos', () => {
      const plan = asignar(
        { fechaDelOrigen: '2025-12-20' },
        { fechaDeInicio: '2025-01-01', ejerciciosCerrados: new Set([2025]) },
      );

      expect(haberDe(plan)).toMatchObject([{ rol: 'otros_ingresos', haber: 112_000 }]);
    });

    it('un movimiento anterior al inicio no tiene partida: todo a otros ingresos', () => {
      const plan = asignar({ ...delBanco, fechaDelOrigen: '2025-12-20' });

      expect(haberDe(plan)).toMatchObject([{ rol: 'otros_ingresos', haber: 112_000 }]);
    });

    it('un movimiento del mismo año va al concepto bancario', () => {
      const plan = asignar({ ...delBanco, fechaDelOrigen: '2026-02-01' });

      expect(haberDe(plan)).toMatchObject([{ rol: 'concepto_bancario', llave: 'concepto-b', haber: 112_000 }]);
    });

    it('un movimiento de un año anterior con partida (sin cerrar o cerrado) va a otros ingresos', () => {
      const anterior = { ...delBanco, fechaDelOrigen: '2025-12-20' };
      const sinCerrar = asignar(anterior, { fechaDeInicio: '2025-01-01' });
      const cerrado = asignar(anterior, { fechaDeInicio: '2025-01-01', ejerciciosCerrados: new Set([2025]) });

      expect(haberDe(sinCerrar)).toMatchObject([{ rol: 'otros_ingresos', haber: 112_000 }]);
      expect(haberDe(cerrado)).toMatchObject([{ rol: 'otros_ingresos', haber: 112_000 }]);
    });
  });

  it('anular la asignación reversa su partida', () => {
    const plan = new ReglaDeAsignacionAnulada().planear(evento('cultivos.asignacion_anulada', { ...asignacion }));

    expect(plan).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: { origen: { modulo: 'cultivos.asignaciones', documentoId: 'asig-1' } },
    });
  });
});
