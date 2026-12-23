import { describe, expect, it } from 'vitest';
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
    mes: '2026-05-01',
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

  it('el Haber depende de dónde quedó el cierre del mes: se busca por la empresa y el período', () => {
    const plan = new ReglaDeDepreciacionCargada().planear(evento('cultivos.depreciacion_cargada', cargo));

    expect(plan).toMatchObject({
      tipo: 'partida',
      partida: {
        segunElOrigen: {
          origen: { modulo: 'activos-fijos.cierres' },
          altaPorDato: { evento: 'activos-fijos.depreciacion_cerrada', llave: 'periodo', valor: '2026-05-01' },
          ejercicioAnterior: [{ rol: 'otros_ingresos', localidadId: 'loc-1', haber: 25_000 }],
          recogidoPorLaApertura: [{ rol: 'apertura_por_regularizar', localidadId: 'loc-1', haber: 25_000 }],
        },
      },
    });
  });

  it('un cargo sin el mes queda como hecho incompleto, sin deducirlo de la fecha', () => {
    const sinMes = evento('cultivos.depreciacion_cargada', { ...cargo, mes: undefined });

    expect(() => new ReglaDeDepreciacionCargada().planear(sinMes)).toThrow(/mes/);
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
    origenDocumentoId: 'doc-1',
    aBolsa: false,
    montoCentavos: 112_000,
    baseCentavos: 100_000,
    ivaNoAcreditableCentavos: 12_000,
  };
  const asignar = (cambios: object = {}) =>
    new ReglaDeCostoAsignado().planear(evento('cultivos.costo_asignado', { ...asignacion, ...cambios }));

  it('parte la base al gasto del concepto y el IVA no acreditable a su rol', () => {
    const plan = asignar();

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cultivos_en_proceso', llave: 'maiz', debe: 112_000 },
      { rol: 'gasto_por_concepto', llave: 'concepto-fert', haber: 100_000 },
      { rol: 'iva_no_acreditable', haber: 12_000, alternativa: { rol: 'gasto_por_concepto', llave: 'concepto-fert' } },
    ]);
  });

  it('el Haber va sin localidad, como el cargo del Libro de compras; el Debe lleva la del ciclo', () => {
    const [alDebe, ...alHaber] = lineasDe(asignar());

    expect(alDebe).toMatchObject({ localidadId: 'loc-1' });
    expect(alHaber.map((linea) => linea.localidadId ?? null)).toEqual([null, null]);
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
    origenDocumentoId: 'mov-1',
  };
  const segunElOrigenDe = (plan: ReturnType<typeof asignar>) =>
    plan.tipo === 'partida' ? plan.partida.segunElOrigen : undefined;

  describe('según dónde quedó el origen (lo decide Contabilidad con la partida real, no con las fechas)', () => {
    it('lleva el Haber del mismo ejercicio y deja las otras dos opciones', () => {
      const segun = segunElOrigenDe(asignar());

      expect(segun).toMatchObject({
        origen: { modulo: 'libro-de-compras.documentos', documentoId: 'doc-1' },
      });
      expect(segun?.ejercicioAnterior).toMatchObject([{ rol: 'otros_ingresos', haber: 112_000 }]);
      expect(segun?.recogidoPorLaApertura).toMatchObject([{ rol: 'apertura_por_regularizar', haber: 112_000 }]);
    });

    it('el origen de un movimiento es el movimiento de Bancos y su Haber va al concepto bancario', () => {
      const plan = asignar(delBanco);

      expect(segunElOrigenDe(plan)?.origen).toEqual({ modulo: 'bancos.movimientos', documentoId: 'mov-1' });
      expect(lineasDe(plan).filter((linea) => linea.haber > 0)).toMatchObject([
        { rol: 'concepto_bancario', llave: 'concepto-b', haber: 112_000 },
      ]);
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
