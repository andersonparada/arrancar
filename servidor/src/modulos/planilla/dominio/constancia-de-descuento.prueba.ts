import { describe, expect, it } from 'vitest';
import { validarConstanciaYPlan } from './constancia-de-descuento.js';
import type { ConstanciaDeDescuento, DatosDeDescuento } from './datos-de-descuento.js';
import { ConstanciaObligatoria, DanosSinAceptacionNiSentencia } from './errores-de-constancia.js';
import { DescuentoInvalido } from './errores-de-descuento.js';

const constancia = (cambios: Partial<ConstanciaDeDescuento> = {}): ConstanciaDeDescuento => ({
  tipo: 'documento_firmado',
  numero: 'P-1',
  fecha: null,
  archivoId: null,
  ...cambios,
});

const deuda = (cambios: Partial<DatosDeDescuento> = {}): DatosDeDescuento => ({
  trabajadorId: 't1',
  conceptoId: 'c1',
  clase: 'deuda_con_el_patrono',
  forma: 'cuota',
  cuotaCentavos: 10_000,
  porcentaje: null,
  montoTotalCentavos: 100_000,
  fechaDeInicio: '2026-03-01',
  juzgado: null,
  expediente: null,
  fechaDeNotificacion: null,
  beneficiarioTerceroId: null,
  autorizacionEscrita: false,
  alcanzaAguinaldoYBono14: false,
  incluyeBonificacion: false,
  alimentosAtrasadosDesde: null,
  subtipoDeDeuda: 'prestamo',
  constancia: constancia(),
  periodosMinimosDelPlan: null,
  enLaLiquidacion: null,
  montoEnLaLiquidacionCentavos: null,
  alcanzaIndemnizacion: false,
  ...cambios,
});

describe('subtipo y constancia de la deuda con el patrono (regla fija, CT arts. 61, 62 y 99)', () => {
  it('un préstamo lleva el documento firmado', () => {
    expect(() => validarConstanciaYPlan(deuda())).not.toThrow();
    expect(() => validarConstanciaYPlan(deuda({ constancia: null }))).toThrow(ConstanciaObligatoria);
    expect(() => validarConstanciaYPlan(deuda({ constancia: constancia({ tipo: 'sentencia' }) }))).toThrow(
      ConstanciaObligatoria,
    );
  });

  it('sin subtipo no se registra una deuda', () => {
    expect(() => validarConstanciaYPlan(deuda({ subtipoDeDeuda: null }))).toThrow(ConstanciaObligatoria);
  });

  it('la tienda lleva el documento de venta con su número', () => {
    const tienda = { subtipoDeDeuda: 'tienda_o_comisariato' as const };
    const venta = (cambios: Partial<ConstanciaDeDescuento>) => constancia({ tipo: 'documento_de_venta', ...cambios });
    expect(() => validarConstanciaYPlan(deuda({ ...tienda, constancia: venta({}) }))).not.toThrow();
    expect(() =>
      validarConstanciaYPlan(deuda({ ...tienda, constancia: venta({ numero: null, fecha: '2026-02-01' }) })),
    ).toThrow(ConstanciaObligatoria);
  });

  it('los daños solo con la aceptación escrita o con una sentencia con su expediente', () => {
    const danos = { subtipoDeDeuda: 'danos' as const, periodosMinimosDelPlan: 5 };
    const con = (cambios: Partial<ConstanciaDeDescuento>) => deuda({ ...danos, constancia: constancia(cambios) });
    expect(() => validarConstanciaYPlan(con({ tipo: 'aceptacion_escrita' }))).not.toThrow();
    expect(() => validarConstanciaYPlan(con({ tipo: 'sentencia', numero: 'C-123-2026' }))).not.toThrow();
    expect(() => validarConstanciaYPlan(con({ tipo: 'sentencia', numero: null, fecha: '2026-01-02' }))).toThrow(
      DanosSinAceptacionNiSentencia,
    );
    expect(() => validarConstanciaYPlan(con({ tipo: 'documento_firmado' }))).toThrow(DanosSinAceptacionNiSentencia);
    expect(() => validarConstanciaYPlan(deuda({ ...danos, constancia: null }))).toThrow(DanosSinAceptacionNiSentencia);
    expect(() => validarConstanciaYPlan(deuda({ ...danos, periodosMinimosDelPlan: null }))).toThrow(DescuentoInvalido);
  });

  it('la constancia lleva el número o la fecha, y el número hasta 60 letras', () => {
    expect(() => validarConstanciaYPlan(deuda({ constancia: constancia({ numero: null }) }))).toThrow(
      ConstanciaObligatoria,
    );
    expect(() => validarConstanciaYPlan(deuda({ constancia: constancia({ numero: 'x'.repeat(61) }) }))).toThrow(
      DescuentoInvalido,
    );
    expect(() =>
      validarConstanciaYPlan(deuda({ constancia: constancia({ numero: null, fecha: '2026-13-40' }) })),
    ).toThrow(DescuentoInvalido);
  });
});

describe('subtipo, constancia y plan en las demás clases', () => {
  const otro = (cambios: Partial<DatosDeDescuento>) =>
    deuda({ clase: 'otro_voluntario', subtipoDeDeuda: null, constancia: null, ...cambios });

  it('solo la deuda lleva subtipo, y el embargo no lleva constancia', () => {
    const embargo = otro({ clase: 'embargo_comun' });
    expect(() => validarConstanciaYPlan(embargo)).not.toThrow();
    expect(() => validarConstanciaYPlan({ ...embargo, constancia: constancia() })).toThrow(DescuentoInvalido);
    expect(() => validarConstanciaYPlan(otro({ subtipoDeDeuda: 'danos' }))).toThrow(DescuentoInvalido);
  });

  it.each([
    ['cuota_sindical', 'solicitud_del_sindicato'],
    ['prestamo_de_tercero', 'autorizacion_del_trabajador'],
    ['otro_voluntario', 'autorizacion_del_trabajador'],
  ] as const)('%s exige su constancia', (clase, tipo) => {
    expect(() => validarConstanciaYPlan(otro({ clase, constancia: constancia({ tipo }) }))).not.toThrow();
    expect(() => validarConstanciaYPlan(otro({ clase }))).toThrow(ConstanciaObligatoria);
    expect(() => validarConstanciaYPlan(otro({ clase, constancia: constancia() }))).toThrow(ConstanciaObligatoria);
  });

  it('el anticipo puede llevar el documento firmado y siempre lleva los períodos de su plan (5 o más)', () => {
    const anticipo = (cambios: Partial<DatosDeDescuento>) =>
      otro({ clase: 'anticipo', periodosMinimosDelPlan: 5, ...cambios });
    expect(() => validarConstanciaYPlan(anticipo({ constancia: constancia() }))).not.toThrow();
    expect(() => validarConstanciaYPlan(anticipo({ constancia: constancia({ tipo: 'sentencia' }) }))).toThrow(
      DescuentoInvalido,
    );
    expect(() => validarConstanciaYPlan(anticipo({ periodosMinimosDelPlan: null }))).toThrow(DescuentoInvalido);
    expect(() => validarConstanciaYPlan(anticipo({ periodosMinimosDelPlan: 4 }))).toThrow(DescuentoInvalido);
    expect(() => validarConstanciaYPlan(otro({ periodosMinimosDelPlan: 5 }))).toThrow(DescuentoInvalido);
  });
});
