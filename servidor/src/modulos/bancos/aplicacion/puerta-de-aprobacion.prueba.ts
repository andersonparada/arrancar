import { describe, expect, it } from 'vitest';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { NivelesDeAprobacion } from '../dominio/aprobaciones/niveles-de-aprobacion.js';
import {
  AcumuladoFijo,
  PoliticaDeAprobacionesFija,
  REGLAS_SIN_APROBACIONES,
} from '../pruebas/dobles-de-aprobaciones.js';
import { PuertaDeAprobacion, type PagoARevisar } from './puerta-de-aprobacion.js';

const operador = { empresaId: 'e', cuentaId: 'c', usuarioId: 'u' } as unknown as Operador;
const niveles = NivelesDeAprobacion.desde([{ desdeCentavos: 25_000, aprobadores: 1 }]);

/** Una conversión que multiplica por 7.5 y recuerda lo que se le pidió. */
function conversionAl7y5() {
  const peticiones: object[] = [];
  return {
    peticiones,
    async delMovimiento(peticion: { monto: string }) {
      peticiones.push(peticion);
      const quetzales = (Number(peticion.monto) * 7.5).toFixed(2);
      return {
        moneda: 'USD',
        tipoDeCambio: '7.5',
        montoEnQuetzales: quetzales,
        fechaDelTipoDeCambio: null,
        avisos: [],
      };
    },
  };
}

function armar(previoCentavos = 0) {
  const politica = new PoliticaDeAprobacionesFija({ ...REGLAS_SIN_APROBACIONES, notasDeDebito: true, niveles });
  const conversion = conversionAl7y5();
  const puerta = new PuertaDeAprobacion({ politica, acumulado: new AcumuladoFijo(previoCentavos), conversion });
  return { puerta, conversion };
}

const nota = (cambios: Partial<PagoARevisar> = {}): PagoARevisar => ({
  tipo: 'nota_de_debito',
  pideElConcepto: true,
  fecha: '2026-12-09',
  monto: '40.00',
  beneficiario: 'Proveedor',
  cuentaDestinoId: null,
  cuentaBancariaId: 'cuenta-en-dolares',
  ...cambios,
});

describe('PuertaDeAprobacion con moneda', () => {
  it('compara el equivalente en quetzales, no el monto en la moneda de la cuenta', async () => {
    const { puerta, conversion } = armar();

    const decision = await puerta.evaluar(operador, nota());

    expect(decision).toMatchObject({ aprobadores: 1, acumuladoCentavos: 30_000, montoEnQuetzalesCentavos: 30_000 });
    expect(conversion.peticiones).toHaveLength(1);
  });

  it('US$30 vale Q225 y no llega al umbral de Q250', async () => {
    const { puerta } = armar();

    expect((await puerta.evaluar(operador, nota({ monto: '30.00' }))).aprobadores).toBe(0);
  });

  it('suma lo previo (ya en quetzales) al equivalente', async () => {
    const { puerta } = armar(5_000);

    const decision = await puerta.evaluar(operador, nota({ monto: '30.00' }));

    expect(decision).toMatchObject({ aprobadores: 1, acumuladoCentavos: 27_500 });
  });

  it('usa el equivalente que traiga el pago, sin consultar ningún tipo', async () => {
    const { puerta, conversion } = armar();

    const decision = await puerta.evaluar(operador, nota({ monto: '10.00', montoEnQuetzales: '300.00' }));

    expect(decision.aprobadores).toBe(1);
    expect(conversion.peticiones).toHaveLength(0);
  });

  it('sin cuenta toma el monto como quetzales', async () => {
    const { puerta, conversion } = armar();
    const { cuentaBancariaId: _cuenta, ...sinCuenta } = nota({ monto: '300.00' });

    expect((await puerta.evaluar(operador, sinCuenta)).aprobadores).toBe(1);
    expect(conversion.peticiones).toHaveLength(0);
  });
});
