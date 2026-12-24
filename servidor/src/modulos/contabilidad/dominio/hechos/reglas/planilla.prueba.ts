import { describe, expect, it } from 'vitest';
import type { LineaDeEventoDePlanilla } from '../../../../core/contratos/planilla.contratos.js';
import { ReglaDePlanillaAnulada, ReglaDePlanillaAprobada } from './planilla-aprobada.js';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';

const linea = (cambios: Partial<LineaDeEventoDePlanilla>): LineaDeEventoDePlanilla => ({
  conceptoId: 'c-sueldo',
  tipo: 'ingreso',
  naturaleza: 'salario_ordinario',
  destino: 'administracion',
  localidadId: 'loc-1',
  moduloDeRubro: null,
  montoCentavos: 100_000,
  trabajadorId: null,
  relacionId: null,
  terceroId: null,
  cotizaIgss: true,
  contraProvisionCentavos: 0,
  excesoCentavos: 0,
  claseDeDescuento: null,
  beneficiarioTerceroId: null,
  descripcion: null,
  reserva: null,
  ...cambios,
});

const politicas = {
  registraProvisiones: true,
  asientaVentajaEconomica: false,
  separaNoDeducibles: false,
  liberacionEnProduccion: 'recuperacion' as const,
};

const planilla = (cambios: object) => ({
  empresaId: 'e',
  planillaId: 'p-1',
  numero: 3,
  anio: 2026,
  tipo: 'ordinaria',
  fechaDeDevengo: '2026-11-30',
  mesDeSeguridadSocial: '2026-11-01',
  relacionesLiquidadas: [],
  liberaciones: [],
  netos: [],
  politicas,
  totales: {},
  lineas: [],
  ...cambios,
});

const aprobar = (cambios: object) =>
  new ReglaDePlanillaAprobada().planear(evento('planilla.planilla_aprobada', planilla(cambios)));

describe('planilla aprobada (§9.3)', () => {
  it('el sueldo con sus cuotas y su neto cuadra y usa la llave de cada cuota (C4)', () => {
    const plan = aprobar({
      lineas: [
        linea({ montoCentavos: 100_000 }),
        linea({ tipo: 'descuento', naturaleza: 'igss_laboral', conceptoId: 'c-igss', montoCentavos: 4_830 }),
        linea({ tipo: 'aporte_patronal', naturaleza: 'igss_patronal', conceptoId: 'c-pat', montoCentavos: 10_670 }),
        linea({ tipo: 'aporte_patronal', naturaleza: 'irtra', conceptoId: 'c-irtra', montoCentavos: 1_000 }),
      ],
      netos: [{ terceroId: 'ter-1', netoCentavos: 95_170 }],
    });

    expect(descuadre(plan)).toBe(0);
    const lineas = lineasDe(plan);
    expect(lineas).toContainEqual(
      expect.objectContaining({ rol: 'planilla_administracion', llave: 'c-sueldo', debe: 100_000 }),
    );
    expect(
      lineas.filter(({ rol }) => rol === 'cuotas_de_seguridad_social_por_pagar').map(({ llave }) => llave),
    ).toEqual(['laboral', 'patronal', 'irtra']);
    expect(lineas).toContainEqual(
      expect.objectContaining({ rol: 'sueldos_por_pagar', terceroId: 'ter-1', haber: 95_170 }),
    );
  });

  it('el aguinaldo de diciembre carga la provisión y solo el exceso va al gasto (C2), junto con la provisión del mes', () => {
    const plan = aprobar({
      lineas: [
        linea({
          naturaleza: 'aguinaldo',
          conceptoId: 'c-agui',
          montoCentavos: 120_000,
          contraProvisionCentavos: 100_000,
          excesoCentavos: 20_000,
          terceroId: 'ter-1',
        }),
        linea({
          tipo: 'provision',
          naturaleza: 'provision_aguinaldo',
          conceptoId: 'c-prov',
          montoCentavos: 8_333,
          terceroId: 'ter-1',
        }),
      ],
      netos: [{ terceroId: 'ter-1', netoCentavos: 120_000 }],
    });

    expect(descuadre(plan)).toBe(0);
    const lineas = lineasDe(plan);
    expect(lineas).toContainEqual(
      expect.objectContaining({ rol: 'provision_aguinaldo', terceroId: 'ter-1', debe: 100_000 }),
    );
    expect(lineas).toContainEqual(expect.objectContaining({ rol: 'planilla_administracion', debe: 20_000 }));
    expect(lineas).toContainEqual(
      expect.objectContaining({ rol: 'provision_aguinaldo', terceroId: 'ter-1', haber: 8_333 }),
    );
  });

  it('las vacaciones gozadas y compensadas cargan la provisión de vacaciones', () => {
    const plan = aprobar({
      lineas: [linea({ naturaleza: 'vacaciones_gozadas', montoCentavos: 50_000, contraProvisionCentavos: 50_000 })],
      netos: [{ terceroId: null, netoCentavos: 50_000 }],
    });

    expect(lineasDe(plan)).toContainEqual(expect.objectContaining({ rol: 'provision_vacaciones', debe: 50_000 }));
    expect(descuadre(plan)).toBe(0);
  });

  it('la especie no entra en el neto: el gasto se acredita a la especie entregada (B1)', () => {
    const plan = aprobar({
      lineas: [
        linea({ montoCentavos: 100_000 }),
        linea({ naturaleza: 'especie_alimentos_campo', conceptoId: 'c-esp', montoCentavos: 20_000 }),
      ],
      netos: [{ terceroId: null, netoCentavos: 100_000 }],
    });

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toContainEqual(
      expect.objectContaining({ rol: 'especie_entregada_al_personal', haber: 20_000 }),
    );
  });

  it('la ventaja económica no se asienta por omisión y se asienta contra el rol si la empresa lo pide', () => {
    const ventaja = linea({ naturaleza: 'ventaja_economica', conceptoId: 'c-vent', montoCentavos: 30_000 });
    const sin = aprobar({ lineas: [ventaja], netos: [] });
    const con = aprobar({ lineas: [ventaja], netos: [], politicas: { ...politicas, asientaVentajaEconomica: true } });

    expect(sin).toMatchObject({ tipo: 'sin_partida' });
    expect(descuadre(con)).toBe(0);
  });

  it('la empresa sin módulo de rubro lleva la producción a la mano de obra de producción (A9)', () => {
    const sin = aprobar({
      lineas: [linea({ destino: 'produccion' })],
      netos: [{ terceroId: null, netoCentavos: 100_000 }],
    });
    const con = aprobar({
      lineas: [linea({ destino: 'produccion', moduloDeRubro: 'cultivos' })],
      netos: [{ terceroId: null, netoCentavos: 100_000 }],
    });

    expect(lineasDe(sin)[0]).toMatchObject({ rol: 'mano_de_obra_de_produccion', llave: 'c-sueldo' });
    expect(lineasDe(con)[0]).toMatchObject({ rol: 'mano_de_obra_por_asignar', llave: 'loc-1' });
  });

  it('sin registrar provisiones, las provisiones no se devengan', () => {
    const plan = aprobar({
      lineas: [
        linea({ tipo: 'provision', naturaleza: 'provision_aguinaldo', conceptoId: 'c-prov', montoCentavos: 8_333 }),
      ],
      politicas: { ...politicas, registraProvisiones: false },
    });

    expect(plan).toMatchObject({ tipo: 'sin_partida' });
  });

  it('las cuotas omitidas se provisionan contra un gasto no deducible (C2 del dictamen)', () => {
    const plan = aprobar({
      lineas: [
        linea({ tipo: 'provision', naturaleza: 'provision_cuotas_omitidas', conceptoId: 'c-om', montoCentavos: 4_830 }),
      ],
    });

    expect(lineasDe(plan).map(({ rol }) => rol)).toEqual([
      'gasto_no_deducible_de_planilla',
      'provision_cuotas_omitidas',
    ]);
  });

  it('con separar no deducibles, el gasto de quien no cotiza lleva esa llave con el concepto como alternativa (A10)', () => {
    const plan = aprobar({
      lineas: [linea({ cotizaIgss: false })],
      netos: [{ terceroId: null, netoCentavos: 100_000 }],
      politicas: { ...politicas, separaNoDeducibles: true },
    });

    expect(lineasDe(plan)[0]).toMatchObject({
      rol: 'planilla_administracion',
      llave: 'no_deducible',
      alternativa: { rol: 'planilla_administracion', llave: 'c-sueldo' },
    });
  });

  it('el ajuste del neto va al rol de ajustes con su concepto como llave (C1) y el ISR a su pasivo propio', () => {
    const plan = aprobar({
      lineas: [
        linea({ montoCentavos: 100_000 }),
        linea({ tipo: 'descuento', naturaleza: 'ajuste_de_neto', conceptoId: 'c-aj', montoCentavos: 10 }),
        linea({ tipo: 'descuento', naturaleza: 'isr', conceptoId: 'c-isr', montoCentavos: 500 }),
      ],
      netos: [{ terceroId: null, netoCentavos: 99_490 }],
    });

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toContainEqual(
      expect.objectContaining({ rol: 'ajustes_de_neto_de_planilla', llave: 'c-aj' }),
    );
    expect(lineasDe(plan)).toContainEqual(expect.objectContaining({ rol: 'isr_de_asalariados_por_pagar', haber: 500 }));
  });

  it('el finiquito libera lo que sobra: baja la provisión y recupera el gasto, o va a la recuperación si era producción', () => {
    const liberacion = {
      conceptoId: 'c-prov',
      tipo: 'indemnizacion',
      localidadId: 'loc-1',
      moduloDeRubro: null,
      terceroId: 'ter-1',
      montoCentavos: 40_000,
    };
    const admin = aprobar({ liberaciones: [{ ...liberacion, destino: 'administracion' }] });
    const produccion = aprobar({ liberaciones: [{ ...liberacion, destino: 'produccion' }] });

    expect(descuadre(admin)).toBe(0);
    expect(lineasDe(admin)).toContainEqual(
      expect.objectContaining({ rol: 'provision_indemnizacion', debe: 40_000, terceroId: 'ter-1' }),
    );
    expect(lineasDe(admin)).toContainEqual(expect.objectContaining({ rol: 'planilla_administracion', haber: 40_000 }));
    expect(lineasDe(produccion)).toContainEqual(
      expect.objectContaining({ rol: 'recuperacion_de_provisiones_laborales', haber: 40_000 }),
    );
  });

  it('la anulación reversa la partida con la fecha de la anulación', () => {
    const plan = new ReglaDePlanillaAnulada().planear(
      evento('planilla.planilla_anulada', { ...planilla({}), fechaDeAnulacion: '2026-12-10' }),
    );

    expect(plan).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: '2026-12-10',
        origen: { modulo: 'planilla.planillas', documentoId: 'p-1' },
        cancelacion: { forma: 'reversar' },
      },
    });
  });

  it('la glosa y el motivo nombran la planilla como la nombra Planilla: número y año', () => {
    const anulada = new ReglaDePlanillaAnulada().planear(
      evento('planilla.planilla_anulada', { ...planilla({}), fechaDeAnulacion: '2026-12-10' }),
    );

    expect(anulada).toMatchObject({ cancelacion: { motivo: 'Planilla 3-2026 anulada' } });
    const aprobada = new ReglaDePlanillaAprobada().planear(
      evento('planilla.planilla_aprobada', planilla({ netos: [{ terceroId: 't', netoCentavos: 100 }] })),
    );
    expect(aprobada).toMatchObject({ partida: { glosa: expect.stringContaining('Planilla 3-2026 (') } });
  });
});
