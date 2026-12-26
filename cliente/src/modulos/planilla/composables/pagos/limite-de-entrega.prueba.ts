import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { edicionDePagoVacia, problemasDelPago } from './edicion-de-pago';
import { avisoDelDiaDePago, resumenDelPago } from './resumen-del-pago';
import { correccionCerrada, problemasDeCorreccion } from './correccion-de-pago';

const DICIEMBRE = { desde: '2026-12-01', hasta: '2026-12-31' };
const edicion = {
  ...edicionDePagoVacia('sin_banco', ['r1']),
  pagador: 'Ana Caal',
  constancias: { r1: 'firma' as const },
};

beforeEach(() => setActivePinia(createPinia()));

describe('el día del pago frente al inicio de la planilla', () => {
  it('antes de los 31 días adelanta el rechazo, en el aviso y en la casilla', () => {
    const lejano = { ...edicion, fecha: '2026-10-30' };

    expect(avisoDelDiaDePago(lejano, DICIEMBRE, '2026-12-26')).toContain('Se acepta desde el 31/10/2026');
    expect(problemasDelPago(lejano, DICIEMBRE.desde).fecha).toContain('es demasiado anterior');
    expect(problemasDelPago({ ...edicion, fecha: '2026-10-31' }, DICIEMBRE.desde)).toEqual({});
  });

  it('dentro de los 31 días avisa el adelanto y lo repite en la confirmación', () => {
    const adelantado = { ...edicion, fecha: '2026-11-28' };
    const datos = { total: null, medio: '', primerDia: DICIEMBRE.desde, ultimoDia: DICIEMBRE.hasta };
    const frase = 'El 28/11/2026 es anterior al inicio de la planilla (01/12/2026).';

    expect(avisoDelDiaDePago(adelantado, DICIEMBRE, '2026-12-26')).toContain(frase);
    expect(resumenDelPago(adelantado, datos)).toContain(frase);
  });

  it('una transferencia se mide con el día de hoy', () => {
    const transferencia = edicionDePagoVacia('transferencia', ['r1']);

    expect(avisoDelDiaDePago(transferencia, DICIEMBRE, '2026-11-28')).toContain('pagó por adelantado');
    expect(avisoDelDiaDePago(transferencia, DICIEMBRE, '2026-12-02')).toBeNull();
  });

  it('al corregir, un año mal escrito se rechaza antes de enviar', () => {
    const correccion = {
      ...correccionCerrada(),
      pagador: 'Ana Caal',
      motivo: 'Se anotó tarde',
      inicio: DICIEMBRE.desde,
    };

    const problemas = problemasDeCorreccion({ ...correccion, fechaDeEntrega: '2019-03-01' }, '2026-12-26');

    expect(problemas.fechaDeEntrega).toContain('es demasiado anterior');
    expect(problemasDeCorreccion({ ...correccion, fechaDeEntrega: '2026-10-31' }, '2026-12-26')).toEqual({});
  });

  it('en transferencia, cheques y retiro el día escrito se revisa y se dice igual', () => {
    for (const forma of ['transferencia', 'cheques', 'retiro'] as const) {
      const edicion = { ...edicionDePagoVacia(forma, ['1']), fecha: '2026-11-30' };

      expect(resumenDelPago(edicion, { total: null, medio: 'Cuenta', ultimoDia: '2026-12-06' })).toContain(
        'El pago queda en noviembre de 2026',
      );
      expect(problemasDelPago({ ...edicion, fecha: '2025-11-30' }, '2026-12-01')).toHaveProperty('fecha');
    }
  });
});

describe('reparto de un retiro', () => {
  const reparto = { ...edicionDePagoVacia('retiro', ['1']), retiroId: 'r' };
  const periodo = { desde: '2026-11-16', hasta: '2026-11-30', retiradoEl: '2026-12-02' };
  const frase = 'El efectivo se retiró el 02/12/2026: no pudo pagarse antes.';

  it('una fecha anterior al retiro se dice al escribirla y detiene el envío', () => {
    const antes = { ...reparto, fecha: '2026-11-30' };

    expect(avisoDelDiaDePago(antes, periodo, '2026-12-26')).toBe(frase);
    expect(problemasDelPago(antes, periodo.desde, periodo.retiradoEl).fecha).toBe(frase);
  });

  it('el día del retiro se acepta', () => {
    const elMismoDia = { ...reparto, fecha: '2026-12-02' };

    expect(problemasDelPago(elMismoDia, periodo.desde, periodo.retiradoEl)).toEqual({});
    expect(avisoDelDiaDePago(elMismoDia, periodo, '2026-12-26')).toBeNull();
  });
});
