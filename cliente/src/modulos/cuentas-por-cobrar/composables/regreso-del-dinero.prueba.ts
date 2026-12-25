import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DatosParaAnularVenta } from '../servicios/ventas.api';
import {
  avisoDeNoSeCobro,
  opcionesDeRegreso,
  partesDeLaDevolucion,
  pideQuienRecibio,
  preguntasDeRegreso,
  respuestasPropuestas,
} from './regreso-del-dinero';

const pago = (pagoId: string, cambios: Partial<DatosParaAnularVenta['pagos'][number]> = {}) => ({
  ...{ pagoId, medioId: 'm', medio: 'Efectivo', esEfectivo: true, esCheque: false, monto: '100.00' },
  ...{ referencia: null, bancoDelCheque: null, destino: 'se_entrega' as const, ...cambios },
});

const datos = (conBancos = false) =>
  ({
    conBancos,
    pagos: [
      pago('a'),
      pago('b', { monto: '50.00' }),
      pago('c', { esEfectivo: false, esCheque: true, medio: 'Cheque', referencia: '778', bancoDelCheque: 'BI' }),
    ],
  }) as DatosParaAnularVenta;

beforeEach(() => setActivePinia(createPinia()));

describe('con qué se regresó el dinero', () => {
  it('junta el efectivo, pregunta cada cheque aparte y propone lo mismo con que entró', () => {
    const preguntas = preguntasDeRegreso(datos());

    expect(preguntas.map((p) => p.propuesta)).toEqual(['efectivo', 'mismo_cheque']);
    expect(preguntas[1]!.titulo).toContain('778, BI');
    expect(partesDeLaDevolucion(preguntas, respuestasPropuestas(preguntas)).map((p) => p.pagoId)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it('con Bancos solo ofrece efectivo, su mismo cheque y no se cobró', () => {
    const [efectivo, cheque] = preguntasDeRegreso(datos(true));

    expect(opcionesDeRegreso(efectivo!, true).map((o) => o.valor)).toEqual(['efectivo', 'no_se_cobro']);
    expect(opcionesDeRegreso(cheque!, true).map((o) => o.valor)).toContain('mismo_cheque');
    expect(opcionesDeRegreso(cheque!, false).map((o) => o.valor)).toContain('transferencia');
  });

  it('si nada se cobró no pide quién recibió y avisa el monto', () => {
    const preguntas = preguntasDeRegreso(datos());
    const no = { devueltoCon: 'no_se_cobro' as const, referencia: '' };
    const partes = partesDeLaDevolucion(preguntas, { efectivo: no, c: no });

    expect(pideQuienRecibio(partes)).toBe(false);
    expect(avisoDeNoSeCobro(preguntas, partes)).toContain('250.00');
  });

  it('avisa que quizá ya se depositó solo si lo declarado no cobrado es efectivo y el guardado no alcanza', () => {
    const preguntas = preguntasDeRegreso(datos());
    const con = (devueltoCon: 'no_se_cobro' | 'efectivo', clave: string) => {
      const respuestas = respuestasPropuestas(preguntas);
      respuestas[clave] = { devueltoCon, referencia: '' };
      return partesDeLaDevolucion(preguntas, respuestas);
    };
    const efectivo = con('no_se_cobro', 'efectivo');

    expect(avisoDeNoSeCobro(preguntas, efectivo, true)).toContain('Quizá ya se depositó.');
    expect(avisoDeNoSeCobro(preguntas, efectivo, false)).not.toContain('Quizá');
    expect(avisoDeNoSeCobro(preguntas, con('no_se_cobro', 'c'), true)).not.toContain('Quizá');
  });
});
