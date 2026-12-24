import { describe, expect, it } from 'vitest';
import { claseDeLaAnulacion } from '../anulaciones-de-lo-recogido.js';
import type { EventoParaRegla, PlanDeHecho } from '../plan-de-hecho.js';
import { ReglaDeAnticipoDePlanillaAnulado } from './planilla-anticipos.js';
import { ReglaDePagoDePlanillaAnulado, ReglaDeRetiroDePlanillaAnulado } from './planilla-pagos.js';
import { ReglaDeReintegroDePlanillaAnulado } from './planilla-reintegros.js';
import { evento } from './pruebas-de-reglas.soporte.js';

const comunes = {
  fechaDeAnulacion: '2026-02-03',
  anio: 2026,
  numero: 1,
  forma: 'cheque',
  tipo: 'reversion',
  pagoId: 'p-1',
  retiroId: 'r-1',
  descuentoId: 'd-1',
  movimientoDeDescuentoId: 'mov-1',
};

const casos: [string, { planear: (hecho: EventoParaRegla) => PlanDeHecho }][] = [
  ['planilla.pago_anulado', new ReglaDePagoDePlanillaAnulado()],
  ['planilla.retiro_anulado', new ReglaDeRetiroDePlanillaAnulado()],
  ['planilla.anticipo_anulado', new ReglaDeAnticipoDePlanillaAnulado()],
  ['planilla.reintegro_anulado', new ReglaDeReintegroDePlanillaAnulado()],
];

describe.each(casos)('%s según cómo lo anuló Bancos (PL-CHQ)', (nombre, regla) => {
  const planear = (cambios: object) => regla.planear(evento(nombre, { ...comunes, ...cambios }));
  const formaDe = (cambios: object) => {
    const plan = planear(cambios);
    return plan.tipo === 'cancelacion' ? plan.cancelacion.cancelacion.forma : plan.tipo;
  };

  it('sin inverso cancela la partida original y cuenta como olvidado en todos los cortes', () => {
    expect(formaDe({ anulacionEnBancos: 'sin_inverso' })).toBe('cancelar');
    expect(claseDeLaAnulacion(evento(nombre, { anulacionEnBancos: 'sin_inverso' }))).toBe('retroactiva');
  });

  it('con inverso reversa con la fecha del inverso', () => {
    expect(planear({ anulacionEnBancos: 'con_inverso' })).toMatchObject({
      cancelacion: { fechaDelHecho: '2026-02-03', cancelacion: { forma: 'reversar' } },
    });
  });

  it('sin Bancos, o guardado antes de traer el dato, reversa en la fecha de anulación', () => {
    expect(formaDe({ anulacionEnBancos: null })).toBe('reversar');
    expect(formaDe({})).toBe('reversar');
  });
});
