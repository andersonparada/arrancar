import { describe, expect, it } from 'vitest';
import { lineaDePrueba, reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import { armarBoleta } from './boleta-de-pago.js';

const opciones = { mostrarAportesPatronales: false };
const periodoCon = (linea: ReturnType<typeof lineaDePrueba>) =>
  armarBoleta(reciboDePrueba({ lineas: [linea] }), opciones).periodo;

describe('el período de un recibo de vacaciones', () => {
  it('es el de su goce, no el de los primeros días de la planilla', () => {
    const goce = { primerDia: '2027-01-04', ultimoDia: '2027-01-20', diasHabiles: '15' };

    expect(periodoCon(lineaDePrueba({ naturaleza: 'vacaciones_gozadas', goce }))).toEqual({
      desde: '2027-01-04',
      hasta: '2027-01-20',
    });
  });

  it('un finiquito con el complemento de un goce conserva su propio período', () => {
    const goce = { primerDia: '2027-01-04', ultimoDia: '2027-01-20', diasHabiles: '15' };

    expect(periodoCon(lineaDePrueba({ naturaleza: 'vacaciones_gozadas', cantidad: null, goce }))).toBeUndefined();
  });

  it('en los demás recibos se usa el de la planilla', () => {
    expect(periodoCon(lineaDePrueba({ naturaleza: 'salario_ordinario' }))).toBeUndefined();
  });
});
