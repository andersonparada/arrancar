import { describe, expect, it } from 'vitest';
import type { LineaDeEventoDePlanilla } from '../../../../core/contratos/planilla.contratos.js';
import { lineasDeUnaLinea } from './planilla-lineas.js';

/* PL-8d (E1, E2 y E4): lo que la planilla aprobada hace con el reintegro, la condonación aplicada y la cuota asumida. */

const linea = (cambios: Partial<LineaDeEventoDePlanilla>): LineaDeEventoDePlanilla => ({
  conceptoId: 'c',
  tipo: 'ingreso',
  naturaleza: 'reintegro_de_descuento',
  destino: 'produccion',
  localidadId: 'loc-1',
  moduloDeRubro: 'cultivos',
  montoCentavos: 25_000,
  trabajadorId: 't-1',
  relacionId: 'r-1',
  terceroId: 'ter-1',
  cotizaIgss: true,
  contraProvisionCentavos: 0,
  excesoCentavos: 0,
  claseDeDescuento: 'anticipo',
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

describe('la condonación aplicada abona el rol que cargó la deuda (E1)', () => {
  const aplicada = (cambios: Partial<LineaDeEventoDePlanilla>) =>
    lineasDeUnaLinea(linea({ tipo: 'descuento', naturaleza: 'condonacion_aplicada', ...cambios }), politicas);

  it('el anticipo vuelve a las cuentas por cobrar del trabajador y no crea un pasivo falso', () => {
    expect(aplicada({})).toMatchObject([{ rol: 'cuentas_por_cobrar_a_empleados', terceroId: 'ter-1', haber: 25_000 }]);
  });

  it('la deuda con el patrono vuelve a préstamos y deudas, con las cuentas por cobrar como alternativa', () => {
    expect(aplicada({ claseDeDescuento: 'deuda_con_el_patrono' })).toMatchObject([
      {
        rol: 'prestamos_y_deudas_de_empleados',
        terceroId: 'ter-1',
        alternativa: { rol: 'cuentas_por_cobrar_a_empleados' },
        haber: 25_000,
      },
    ]);
  });
});

describe('el reintegro de un descuento nunca es gasto ni costo (E2)', () => {
  const reintegro = (cambios: Partial<LineaDeEventoDePlanilla>) => lineasDeUnaLinea(linea(cambios), politicas);

  it('de un anticipo carga las cuentas por cobrar del trabajador, aunque su destino sea producción', () => {
    const lineas = reintegro({});

    expect(lineas).toMatchObject([{ rol: 'cuentas_por_cobrar_a_empleados', terceroId: 'ter-1', debe: 25_000 }]);
    expect(lineas.some(({ rol }) => rol === 'mano_de_obra_por_asignar' || rol === 'mano_de_obra_de_produccion')).toBe(
      false,
    );
  });

  it('de un embargo carga las retenciones con el beneficiario y la reserva de P-14', () => {
    const reserva = { permiso: 'planilla.embargos.ver', referencia: 'EMB-1' };
    const lineas = reintegro({
      claseDeDescuento: 'embargo_comun',
      beneficiarioTerceroId: 'juz-1',
      descripcion: 'Retención judicial',
      reserva,
    });

    expect(lineas).toMatchObject([
      { rol: 'retenciones_a_terceros_por_pagar', terceroId: 'juz-1', reserva, debe: 25_000 },
    ]);
  });
});

describe('la cuota laboral asumida por el patrono (E4)', () => {
  it('carga su rol propio, con el gasto no deducible como alternativa, y abona la cuota laboral por pagar', () => {
    const lineas = lineasDeUnaLinea(
      linea({ tipo: 'aporte_patronal', naturaleza: 'igss_laboral_asumida', claseDeDescuento: null }),
      politicas,
    );

    expect(lineas).toMatchObject([
      {
        rol: 'cuota_laboral_asumida_por_el_patrono',
        debe: 25_000,
        alternativa: { rol: 'gasto_no_deducible_de_planilla' },
      },
      { rol: 'cuotas_de_seguridad_social_por_pagar', llave: 'laboral', haber: 25_000 },
    ]);
  });
});

describe('una línea de descuento sin su clase (§37.18, decisión 5)', () => {
  it('no adivina la cuenta: el hecho queda incompleto', () => {
    const sinClase = linea({ tipo: 'descuento', naturaleza: 'condonacion_aplicada', claseDeDescuento: null });

    expect(() => lineasDeUnaLinea(sinClase, politicas)).toThrow('claseDeDescuento');
  });
});
