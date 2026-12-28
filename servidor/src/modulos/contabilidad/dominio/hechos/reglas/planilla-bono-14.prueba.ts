import { describe, expect, it } from 'vitest';
import type { LineaDeEventoDePlanilla } from '../../../../core/contratos/planilla.contratos.js';
import { ReglaDePlanillaAprobada } from './planilla-aprobada.js';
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

describe('planilla de Bono 14 (PL-20c-1, partidas del contador)', () => {
  const bono = (montoCentavos: number, contraProvisionCentavos: number) =>
    linea({
      naturaleza: 'bono_14',
      conceptoId: 'c-bono',
      destino: 'produccion',
      montoCentavos,
      contraProvisionCentavos,
      excesoCentavos: montoCentavos - contraProvisionCentavos,
      terceroId: 'ter-1',
    });
  const delBono = (lineas: LineaDeEventoDePlanilla[], netoCentavos: number) =>
    aprobar({
      tipo: 'bono_14',
      periodoDePrestacion: '2026-07-01',
      fechaDeDevengo: '2027-07-09',
      lineas,
      netos: [{ terceroId: 'ter-1', netoCentavos }],
    });
  const resumen = (plan: ReturnType<typeof aprobar>) =>
    lineasDe(plan).map(({ rol, debe, haber }) => [rol, debe, haber]);

  it('A: con la provisión suficiente, solo provisión contra sueldos por pagar', () => {
    expect(resumen(delBono([bono(420_000, 420_000)], 420_000))).toEqual([
      ['provision_bono_14', 420_000, 0],
      ['sueldos_por_pagar', 0, 420_000],
    ]);
  });

  it('B: lo que falta de provisión va al costo', () => {
    const plan = delBono([bono(450_000, 435_000)], 450_000);

    expect(resumen(plan)).toEqual([
      ['provision_bono_14', 435_000, 0],
      ['mano_de_obra_de_produccion', 15_000, 0],
      ['sueldos_por_pagar', 0, 450_000],
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it('E: con un embargo, la provisión completa se reparte entre la retención y los sueldos por pagar', () => {
    const embargo = linea({
      tipo: 'descuento',
      naturaleza: 'descuento_judicial',
      claseDeDescuento: 'embargo_comun',
      beneficiarioTerceroId: 'ter-juzgado',
      conceptoId: 'c-embargo',
      montoCentavos: 50_000,
      terceroId: 'ter-1',
    });
    const plan = delBono([bono(420_000, 420_000), embargo], 370_000);

    expect(resumen(plan)).toEqual([
      ['provision_bono_14', 420_000, 0],
      ['retenciones_a_terceros_por_pagar', 0, 50_000],
      ['sueldos_por_pagar', 0, 370_000],
    ]);
  });

  it('la glosa dice qué se paga y de qué período', () => {
    expect(delBono([bono(100, 100)], 100)).toMatchObject({
      partida: { glosa: 'Planilla 3-2026 (Bono 14, julio 2026 a junio 2027)' },
    });
  });
});
