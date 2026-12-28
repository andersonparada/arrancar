/** Caso 7 del goce de vacaciones: la partida del recibo de 17 días de un jornal, con parte contra la provisión. */
import { describe, expect, it } from 'vitest';
import type { LineaDeEventoDePlanilla } from '../../../../core/contratos/planilla.contratos.js';
import { ReglaDePlanillaAprobada } from './planilla-aprobada.js';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';

const linea = (
  naturaleza: LineaDeEventoDePlanilla['naturaleza'],
  montoCentavos: number,
  cambios: Partial<LineaDeEventoDePlanilla> = {},
): LineaDeEventoDePlanilla => ({
  conceptoId: `c-${naturaleza}`,
  tipo: 'ingreso',
  naturaleza,
  destino: 'produccion',
  localidadId: 'loc-1',
  moduloDeRubro: null,
  montoCentavos,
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

const DESCUENTO = { tipo: 'descuento' } as const;
const APORTE = { tipo: 'aporte_patronal' } as const;
const PROVISION = { tipo: 'provision' } as const;

const LINEAS = [
  linea('vacaciones_gozadas', 220_018, { contraProvisionCentavos: 194_667, excesoCentavos: 25_351 }),
  linea('bonificacion_incentivo', 14_167),
  linea('igss_laboral', 10_627, DESCUENTO),
  linea('igss_patronal', 23_475, APORTE),
  linea('irtra', 2_200, APORTE),
  linea('intecap', 2_201, APORTE),
  linea('provision_aguinaldo', 18_335, PROVISION),
  linea('provision_bono_14', 18_335, PROVISION),
  linea('provision_vacaciones', 9_167, PROVISION),
];

describe('la partida de una planilla de vacaciones', () => {
  const plan = new ReglaDePlanillaAprobada().planear(
    evento('planilla.planilla_aprobada', {
      empresaId: 'e',
      planillaId: 'p-1',
      numero: 4,
      anio: 2027,
      tipo: 'vacaciones',
      fechaDeDevengo: '2027-02-28',
      mesDeSeguridadSocial: '2027-02-01',
      relacionesLiquidadas: [],
      liberaciones: [],
      netos: [{ terceroId: 'ter-1', netoCentavos: 223_558 }],
      politicas: {
        registraProvisiones: true,
        asientaVentajaEconomica: false,
        separaNoDeducibles: false,
        liberacionEnProduccion: 'recuperacion',
      },
      totales: {},
      lineas: LINEAS,
    }),
  );
  const lineas = lineasDe(plan);

  it('Debe = Haber = Q3,078.98', () => {
    expect(descuadre(plan)).toBe(0);
    expect(lineas.reduce((suma, { debe }) => suma + debe, 0)).toBe(307_898);
  });

  it('carga Q1,946.67 a la provisión de vacaciones y el exceso de Q253.51 al costo', () => {
    expect(lineas).toContainEqual(expect.objectContaining({ rol: 'provision_vacaciones', debe: 194_667 }));
    expect(lineas).toContainEqual(expect.objectContaining({ debe: 25_351 }));
  });
});
