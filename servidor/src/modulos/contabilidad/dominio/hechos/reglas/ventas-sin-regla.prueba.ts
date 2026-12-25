import { describe, expect, it } from 'vitest';
import type { ContextoDeReglas } from '../plan-de-hecho.js';
import { planDesdeElInicio } from '../plan-desde-el-inicio.js';
import { evento } from './pruebas-de-reglas.soporte.js';
import { ReglaDeVentasSinRegla } from './ventas-sin-regla.js';

const contexto = (aperturaArmadaEn: Date | null = null) =>
  ({ fechaDeInicio: '2026-06-01', aperturaArmadaEn }) as ContextoDeReglas;
const regla = new ReglaDeVentasSinRegla();

describe('lo de Ventas y cobros y del Libro de ventas sin regla', () => {
  it('queda a la vista con la fecha de su anulación y qué hacer', () => {
    const anulado = evento('cuentas-por-cobrar.castigo_anulado', {
      ...{ fecha: '2026-07-01', fechaDeAnulacion: '2026-07-09' },
    });
    const delLibro = evento('libro-de-ventas.documento_registrado', { fecha: '2026-07-02' });

    expect(regla.planear(anulado)).toMatchObject({ tipo: 'sin_regla', fechaDelHecho: '2026-07-09' });
    expect(regla.planear(delLibro)).toMatchObject({ detalle: expect.stringContaining('márquelo como resuelto') });
  });

  it('no se ofrece a lo que ya tiene regla', () => {
    const resto = new ReglaDeVentasSinRegla(['cuentas-por-cobrar.cobro_registrado']);

    expect(resto.nombres).not.toContain('cuentas-por-cobrar.cobro_registrado');
    expect(resto.nombres).toContain('cuentas-por-cobrar.cobro_anulado');
  });

  it('lo anterior al inicio no queda pendiente, salvo que se registre con la apertura ya armada', () => {
    const viejo = evento('cuentas-por-cobrar.castigo_registrado', { fecha: '2026-05-01' });
    const plan = regla.planear(viejo);

    expect(planDesdeElInicio(plan, contexto(), viejo)).toBeNull();
    expect(planDesdeElInicio(plan, contexto(new Date('2000-01-01')), viejo)).toMatchObject({
      fechaDelHecho: '2026-06-01',
    });
  });
});
