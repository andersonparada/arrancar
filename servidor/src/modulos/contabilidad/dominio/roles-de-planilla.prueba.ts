import { describe, expect, it } from 'vitest';
import { DEFINICIONES_DE_ROLES } from './roles-de-enlace.js';
import { ReglaDePlanillaAprobada } from './hechos/reglas/planilla-aprobada.js';
import { evento, lineasDe } from './hechos/reglas/pruebas-de-reglas.soporte.js';

describe('los roles de Planilla sin cuenta no detienen nada: se dicen según la operación o tienen alternativa', () => {
  it.each([
    'especie_entregada_al_personal',
    'ajustes_de_neto_de_planilla',
    'provision_cuotas_omitidas',
    'mano_de_obra_por_asignar',
  ] as const)('%s se enlaza según la operación', (rol) => {
    expect(DEFINICIONES_DE_ROLES[rol]).toMatchObject({ segunOperacion: true, opcional: false });
  });

  it.each(['recuperacion_de_provisiones_laborales', 'gasto_no_deducible_de_planilla'] as const)(
    '%s es opcional y dice qué pasa si falta',
    (rol) => {
      expect(DEFINICIONES_DE_ROLES[rol].opcional).toBe(true);
      expect(DEFINICIONES_DE_ROLES[rol].siFalta).toEqual(expect.any(String));
    },
  );

  it('solo un rol opcional lleva el texto de qué pasa si falta', () => {
    const conTexto = Object.values(DEFINICIONES_DE_ROLES).filter(({ siFalta }) => siFalta !== null);

    expect(conTexto.every(({ opcional }) => opcional)).toBe(true);
  });
});

describe('las alternativas de las líneas de Planilla', () => {
  const base = {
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
    totales: {},
    lineas: [],
    politicas: {
      registraProvisiones: true,
      asientaVentajaEconomica: false,
      separaNoDeducibles: false,
      liberacionEnProduccion: 'recuperacion' as const,
    },
  };
  const planear = (cambios: object) =>
    lineasDe(new ReglaDePlanillaAprobada().planear(evento('planilla.planilla_aprobada', { ...base, ...cambios })));

  it('el gasto no deducible por cuotas omitidas tiene las pérdidas no deducibles como alternativa', () => {
    const lineas = planear({
      lineas: [
        {
          conceptoId: 'c-omitida',
          tipo: 'provision',
          naturaleza: 'provision_cuotas_omitidas',
          destino: 'administracion',
          localidadId: 'loc-1',
          moduloDeRubro: null,
          montoCentavos: 5_000,
          trabajadorId: null,
          relacionId: null,
          terceroId: null,
          cotizaIgss: false,
          contraProvisionCentavos: 0,
          excesoCentavos: 0,
          beneficiarioTerceroId: null,
        },
      ],
    });

    expect(lineas[0]).toMatchObject({
      rol: 'gasto_no_deducible_de_planilla',
      alternativa: { rol: 'perdidas_no_deducibles' },
    });
  });

  it('la recuperación de una provisión de producción tiene el gasto de su naturaleza como alternativa', () => {
    const lineas = planear({
      liberaciones: [
        {
          conceptoId: 'c-prov',
          tipo: 'vacaciones',
          destino: 'produccion',
          localidadId: 'loc-1',
          moduloDeRubro: null,
          terceroId: 'ter-1',
          montoCentavos: 40_000,
        },
      ],
    });

    expect(lineas).toContainEqual(
      expect.objectContaining({
        rol: 'recuperacion_de_provisiones_laborales',
        alternativa: expect.objectContaining({ llave: 'c-prov' }),
      }),
    );
  });

  const liberacionDeProduccion = (moduloDeRubro: string | null) => ({
    conceptoId: 'c-prov',
    tipo: 'vacaciones',
    destino: 'produccion',
    localidadId: 'loc-1',
    moduloDeRubro,
    terceroId: 'ter-1',
    montoCentavos: 10_000,
  });
  const porAsignar = { ...base.politicas, liberacionEnProduccion: 'por_asignar' as const };

  it('una liberación parcial de producción sin módulo de rubro va a la recuperación, nunca a «por asignar»', () => {
    const lineas = planear({ politicas: porAsignar, liberaciones: [liberacionDeProduccion(null)] });

    expect(lineas.map(({ rol }) => rol)).toContain('recuperacion_de_provisiones_laborales');
    expect(lineas.map(({ rol }) => rol)).not.toContain('mano_de_obra_por_asignar');
  });

  it('con módulo de rubro y la política «por asignar», la liberación de producción va a mano de obra por asignar', () => {
    const lineas = planear({ politicas: porAsignar, liberaciones: [liberacionDeProduccion('ganaderia')] });

    expect(lineas).toContainEqual(
      expect.objectContaining({ rol: 'mano_de_obra_por_asignar', llave: 'loc-1', haber: 10_000 }),
    );
  });
});
