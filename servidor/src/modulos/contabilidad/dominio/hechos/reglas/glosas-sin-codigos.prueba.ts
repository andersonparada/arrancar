import { describe, expect, it } from 'vitest';
import { ReglaDeActivoDadoDeBaja } from './activos-fijos-bajas.js';
import { ReglaDeAjusteRegistrado } from './cuentas-por-pagar-ajustes.js';
import { ReglaDePagoRegistrado } from './cuentas-por-pagar-pagos.js';
import { ReglaDeDocumentoAnulado } from './libro-de-compras-bajas.js';
import { nombreEnGlosa } from './nombres-en-glosas.js';
import type { PlanDeHecho, ReglaDeHecho } from '../plan-de-hecho.js';

const CONTEXTO = { fechaDeInicio: '2026-01-01' } as never;

const planear = (regla: ReglaDeHecho, datos: object, version = 1): PlanDeHecho =>
  regla.planear({ nombre: regla.nombres[0]!, version, datos } as never, CONTEXTO);

const glosaDe = (plan: PlanDeHecho): string => {
  if (plan.tipo === 'partida') return plan.partida.glosa;
  return plan.tipo === 'cancelacion' ? plan.cancelacion.motivo : '';
};

const PAGO = {
  numero: 9,
  forma: 'nota_de_debito',
  montoEnQuetzalesCentavos: 10_000,
  fecha: '2026-11-05',
  proveedorId: 'p',
  pagoId: 'x',
  efecto: 'efectivo',
};

describe('las glosas no muestran códigos internos', () => {
  it('el pago a un proveedor dice la forma con palabras', () => {
    expect(glosaDe(planear(new ReglaDePagoRegistrado(), PAGO))).toBe('Pago 9 a proveedor (nota de débito)');
  });

  it('el ajuste de una nota y la baja de un activo dicen la causa con palabras', () => {
    const ajuste = { causa: 'no_recuperable', efecto: 'perdida', montoEnQuetzalesCentavos: 100, numero: '3' };
    const baja = { causa: 'devuelto_al_dueno', costoCentavos: 100, depreciacionAcumuladaContableCentavos: 0 };

    expect(glosaDe(planear(new ReglaDeAjusteRegistrado(), ajuste))).toBe('Ajuste de la nota 3 (no se recuperará)');
    expect(glosaDe(planear(new ReglaDeActivoDadoDeBaja(), baja))).toBe('Baja de un activo fijo (devuelto a su dueño)');
  });

  it('la anulación de una compra dice la causa con palabras', () => {
    const datos = { causa: 'error_de_captura', fecha: '2026-11-05', documentoId: 'd' };

    expect(glosaDe(planear(new ReglaDeDocumentoAnulado(), datos, 2))).toBe(
      'Documento anulado en el libro de compras (error de captura)',
    );
  });

  it('un código nuevo se lee al menos sin guiones bajos', () => {
    expect(nombreEnGlosa('algo_nuevo')).toBe('algo nuevo');
  });
});
