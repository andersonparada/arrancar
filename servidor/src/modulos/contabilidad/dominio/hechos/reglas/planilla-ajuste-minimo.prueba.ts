import { describe, expect, it } from 'vitest';
import type { EventoParaRegla } from '../plan-de-hecho.js';
import { ReglaDeAjusteMinimoAnulado, ReglaDeAjusteMinimoRegistrado } from './planilla-ajuste-minimo.js';
import { ReglaDeDeclaracionPagada } from './planilla-declaraciones.js';

const evento = (nombre: string, datos: object) => ({ nombre, datos }) as unknown as EventoParaRegla;
const ajuste = {
  declaracionId: 'd1',
  mes: '2027-03-01',
  fecha: '2027-03-31',
  partes: [
    { destino: 'produccion', localidadId: 'finca', montoCentavos: 36560 },
    { destino: 'administracion', localidadId: null, montoCentavos: 1000 },
  ],
};
const pago = {
  declaracionId: 'd1',
  mes: '2027-03-01',
  fecha: '2027-04-10',
  cuentaBancariaId: 'cb1',
  laboralCentavos: 27057,
  patronalCentavos: 59773,
  irtraCentavos: 0,
  intecapCentavos: 0,
};

const lineasDe = (plan: unknown) => (plan as { partida: { lineas: object[] } }).partida.lineas;

describe('el ajuste a la cuota mínima en Contabilidad', () => {
  it('carga el gasto de cada destino contra las cuotas por pagar, con fecha del mes declarado', () => {
    const plan = new ReglaDeAjusteMinimoRegistrado().planear(evento('planilla.ajuste_minimo_registrado', ajuste));
    expect(plan).toMatchObject({ partida: { fechaDelHecho: '2027-03-31' } });
    expect(lineasDe(plan)).toEqual([
      { rol: 'mano_de_obra_de_produccion', localidadId: 'finca', debe: 36560, haber: 0 },
      { rol: 'planilla_administracion', localidadId: null, debe: 1000, haber: 0 },
      { rol: 'cuotas_de_seguridad_social_por_pagar', llave: 'ajuste_minimo', debe: 0, haber: 37560 },
    ]);
  });

  it('se reversa al anular, con la fecha del ajuste y no con la de la anulación', () => {
    const plan = new ReglaDeAjusteMinimoAnulado().planear(
      evento('planilla.ajuste_minimo_anulado', { ...ajuste, partes: [], fechaDeAnulacion: '2027-04-02' }),
    );
    expect(plan).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: { fechaDelHecho: '2027-03-31', cancelacion: { forma: 'reversar' } },
    });
  });

  it('el pago cancela el ajuste, manda la mora a no deducibles y no toca el gasto', () => {
    const datos = { ...pago, ajusteCentavos: 46026, redondeoAFavorCentavos: 0, montoCentavos: 133356 };
    const plan = new ReglaDeDeclaracionPagada().planear(evento('planilla.declaracion_pagada', datos));
    expect(lineasDe(plan)).toContainEqual(
      expect.objectContaining({ rol: 'cuotas_de_seguridad_social_por_pagar', llave: 'ajuste_minimo', debe: 46026 }),
    );
    expect(lineasDe(plan)).toContainEqual(expect.objectContaining({ rol: 'perdidas_no_deducibles', debe: 500 }));
  });

  it('el redondeo a favor cuadra contra otros ingresos', () => {
    const datos = { ...pago, ajusteCentavos: 0, redondeoAFavorCentavos: 50, montoCentavos: 86780 };
    const plan = new ReglaDeDeclaracionPagada().planear(evento('planilla.declaracion_pagada', datos));
    expect(lineasDe(plan)).toContainEqual(expect.objectContaining({ rol: 'otros_ingresos', haber: 50 }));
    expect(lineasDe(plan)).not.toContainEqual(expect.objectContaining({ rol: 'perdidas_no_deducibles' }));
  });
});
