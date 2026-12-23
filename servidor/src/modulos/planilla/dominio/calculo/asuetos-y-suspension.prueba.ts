import { describe, expect, it } from 'vitest';
import {
  CONDICION_DE_JORNAL,
  CONDICION_DE_SUELDO,
  asignadoDe,
  codigosDeAviso,
  diasDeJornal,
  entradaDeEjemplo,
  entradaDeJornalero,
  montoDe,
  novedadDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';

const SEMANA_DEL_1_DE_MAYO = { desde: '2026-04-27', hasta: '2026-05-03' };
const DIA_DEL_TRABAJO = {
  fecha: '2026-05-01',
  nombre: 'Día del Trabajo',
  medioDia: false,
  aplicaA: 'todos',
  origen: 'ley',
} as const;

const entradaConAsueto = (
  asueto: typeof DIA_DEL_TRABAJO | { fecha: string; nombre: string; medioDia: true; aplicaA: 'todos'; origen: 'ley' },
) =>
  entradaDeJornalero({
    periodo: SEMANA_DEL_1_DE_MAYO,
    tramos: [tramoDe(SEMANA_DEL_1_DE_MAYO, CONDICION_DE_JORNAL, [asignadoDe('jornal')])],
    novedades: diasDeJornal(4, '2026-04-27'),
    novedadesPrevias: diasDeJornal(6, '2026-04-20'),
    asuetos: [asueto],
  });

describe('asuetos del jornalero (CT arts. 127 y 129)', () => {
  it('se paga con el promedio diario de la semana anterior y suma un día pagado', () => {
    const recibo = reciboDe(entradaConAsueto(DIA_DEL_TRABAJO));

    expect(montoDe(recibo, 'ASUETO')).toBe(11_000);
    expect(montoDe(recibo, 'JORNAL')).toBe(44_000);
    // El asueto cuenta como día y suma a la base (PL-DESC-a): (440 + 110) ÷ 6 = Q91.67; solo la falta lo rebaja.
    expect(montoDe(recibo, 'SEPTIMO')).toBe(9_167);
    // 4 laborados + 1 asueto + 5/6 de séptimo = 5.8333 días × Q8.3333 = Q48.61
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(4_861);
    expect(recibo.lineas.find((l) => l.codigo === 'ASUETO')).toMatchObject({
      semanaDesde: '2026-04-27',
      cantidad: '1.00',
    });
  });

  it('el medio día de asueto paga la mitad y suma medio día', () => {
    const recibo = reciboDe(
      entradaConAsueto({ fecha: '2026-05-01', nombre: 'Medio día', medioDia: true, aplicaA: 'todos', origen: 'ley' }),
    );

    expect(montoDe(recibo, 'ASUETO')).toBe(5_500);
  });

  it('sin trabajo la semana anterior, paga el salario diario de la condición', () => {
    const base = entradaConAsueto(DIA_DEL_TRABAJO);
    const recibo = reciboDe({ ...base, novedadesPrevias: [] });

    expect(montoDe(recibo, 'ASUETO')).toBe(11_000);
  });

  it('un asueto fuera de la relación laboral no se paga', () => {
    const base = entradaConAsueto(DIA_DEL_TRABAJO);
    const tramo = tramoDe({ desde: '2026-04-27', hasta: '2026-04-30' }, CONDICION_DE_JORNAL, [asignadoDe('jornal')]);
    const recibo = reciboDe({ ...base, tramos: [tramo] });

    expect(montoDe(recibo, 'ASUETO')).toBe(0);
  });
});

describe('suspensión sin cobertura del IGSS (C11, CT art. 67)', () => {
  const sinIgss = (cambios: Parameters<typeof entradaDeEjemplo>[0] = {}) => {
    const base = entradaDeEjemplo();
    const trabajador = {
      ...base.trabajador,
      afiliadoIgss: false,
      numeroDeAfiliacion: null,
      inicioDeLaRelacion: '2025-12-01',
      antiguedadDesde: '2025-12-01',
    };
    return entradaDeEjemplo({ trabajador, ...cambios });
  };
  const suspension = (cantidad: string) =>
    novedadDe({
      fecha: '2026-03-10',
      clase: 'ausencia',
      motivoDeAusencia: 'suspension_sin_cobertura_igss',
      conceptoId: null,
      cantidad,
    });

  it('el patrono paga la mitad del salario diario por los días que cubre la escala', () => {
    const recibo = reciboDe(sinIgss({ novedades: [suspension('3.00')] }));

    // 3 días × Q133.3333 × 50 % = Q200.00; los 3 días bajan del sueldo.
    expect(montoDe(recibo, 'SUSP_SIN_IGSS')).toBe(20_000);
    expect(recibo.diasPagados).toBe('27.00');
    expect(montoDe(recibo, 'SUELDO')).toBe(360_000);
    expect(codigosDeAviso(recibo)).toContain('suspension_sin_cobertura_igss');
  });

  it('el pago es de la naturaleza del complemento del subsidio: paga ISR, no cotiza', () => {
    const recibo = reciboDe(sinIgss({ novedades: [suspension('3.00')] }));
    const linea = recibo.lineas.find((l) => l.codigo === 'SUSP_SIN_IGSS');

    expect(linea?.afectaciones).toMatchObject({ afectaSeguridadSocial: false, afectaIsr: true });
  });

  it('no paga más allá de los meses que cubre su antigüedad, restando lo ya cubierto', () => {
    const entrada = sinIgss({
      novedades: [suspension('3.00')],
      suspension: { escala: entradaDeEjemplo().suspension.escala, diasYaCubiertos: '29', inicioDeLaSuspension: null },
    });

    // Antigüedad de 3 meses: 1 mes (30 días) cubierto; ya van 29, queda 1 día × Q133.3333 × 50 % = Q66.67.
    expect(montoDe(reciboDe(entrada), 'SUSP_SIN_IGSS')).toBe(6_667);
  });

  it('la escala se mide al inicio de la suspensión aunque esta continúe en otra planilla', () => {
    // Antigüedad desde 2026-01-15; la suspensión empezó el 2026-03-12 (menos de 2 meses): no hay nada que pagar,
    // aunque la novedad del 16 ya sea posterior a los 2 meses.
    const trabajador = { ...sinIgss().trabajador, antiguedadDesde: '2026-01-15' };
    const continuacion = novedadDe({
      fecha: '2026-03-16',
      clase: 'ausencia',
      motivoDeAusencia: 'suspension_sin_cobertura_igss',
      conceptoId: null,
      cantidad: '3.00',
    });
    const escala = entradaDeEjemplo().suspension.escala;
    const desdeElInicio = { escala, diasYaCubiertos: '0', inicioDeLaSuspension: '2026-03-12' };
    const recibo = reciboDe(sinIgss({ trabajador, novedades: [continuacion], suspension: desdeElInicio }));

    expect(montoDe(recibo, 'SUSP_SIN_IGSS')).toBe(0);
  });

  it('con menos de dos meses de antigüedad la escala aún no obliga a pagar', () => {
    const base = sinIgss({ novedades: [suspension('3.00')] });
    const recibo = reciboDe({
      ...base,
      trabajador: { ...base.trabajador, inicioDeLaRelacion: '2026-02-15', antiguedadDesde: '2026-02-15' },
    });

    expect(montoDe(recibo, 'SUSP_SIN_IGSS')).toBe(0);
  });

  it('un reingreso con la antigüedad heredada cuenta la escala desde ella, no desde el inicio de la relación', () => {
    const base = sinIgss({ novedades: [suspension('3.00')] });
    const trabajador = { ...base.trabajador, inicioDeLaRelacion: '2026-02-15', antiguedadDesde: '2025-07-01' };
    const recibo = reciboDe({ ...base, trabajador });

    // 8 meses de antigüedad heredada: la escala cubre 2 meses aunque la relación vigente lleve semana y media.
    expect(montoDe(recibo, 'SUSP_SIN_IGSS')).toBe(20_000);
  });

  it('un sueldo de destajo sin salario no tiene con qué calcular el pago', () => {
    const condicion = {
      ...CONDICION_DE_SUELDO,
      salarioBase: null,
      unidadDelSalario: null,
      tipoDePago: 'destajo' as const,
    };
    const tramo = tramoDe({ desde: '2026-03-01', hasta: '2026-03-31' }, condicion, [
      asignadoDe('destajo', { valor: '30.00', cantidad: '1' }),
    ]);
    const recibo = reciboDe(sinIgss({ tramos: [tramo], novedades: [suspension('3.00')] }));

    expect(montoDe(recibo, 'SUSP_SIN_IGSS')).toBe(0);
  });
});
