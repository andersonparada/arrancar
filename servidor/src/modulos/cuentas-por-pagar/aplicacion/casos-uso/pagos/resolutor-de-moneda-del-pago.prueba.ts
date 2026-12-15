import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CuentaParaPagar } from '../../../../core/contratos/bancos.contratos.js';
import type { TipoVigente } from '../../../../core/monedas/dominio/tipo-vigente.js';
import {
  MonedasMezcladasEnElPago,
  TipoDeCambioDelPagoNoEditable,
} from '../../../dominio/errores-de-pagos-en-moneda.js';
import { TarjetaEnQuetzalesNoPermitida } from '../../../dominio/errores-de-pago-con-tarjeta.js';
import { documentoSembrado } from '../../../pruebas/dobles-de-aplicaciones.js';
import type { MovimientoCreado } from '../../puertos/puertos-de-pagos.js';
import type { LineaRevisada } from './dependencias-de-pagos.js';
import type { PeticionDePago } from './peticion-de-pago.js';
import { ResolutorDeMonedaDelPago } from './resolutor-de-moneda-del-pago.js';

const operador = { usuarioId: 'u', cuentaId: 'c', empresaId: 'e', esSuperacceso: false } as Operador;
const FECHA = '2026-12-01';

const cuenta = (cuentaBancariaId: string, moneda: string, chequeraId: string): CuentaParaPagar => ({
  cuentaBancariaId,
  nombre: cuentaBancariaId,
  bancoNombre: null,
  numero: '1',
  moneda,
  saldoCentavos: 0,
  tipo: 'monetaria',
  limiteDeCreditoCentavos: null,
  saldoPorPagarCentavos: null,
  chequeras: [{ chequeraId, serie: null, siguienteChequeId: null, siguienteNumero: 1 }],
});

let tarjetaEnQuetzales = true;

const resolutor = () =>
  new ResolutorDeMonedaDelPago({
    bancos: {
      medios: async () => ({ cuentas: [cuenta('en-gtq', 'GTQ', 'q-gtq'), cuenta('en-usd', 'USD', 'q-usd')] }),
    },
    tiposDeCambio: {
      pideConfirmarElTipoAnterior: async () => true,
      avisaCorteQueNoEsFinDeMes: async () => true,
      permiteTarjetaEnQuetzalesConDeudaExtranjera: async () => tarjetaEnQuetzales,
      vigente: async (moneda: string, fecha: string): Promise<TipoVigente> => ({
        ...{ moneda, fecha, fechaDelTipo: fecha, compra: null, venta: null },
        ...{ referencia: '7.5', origen: 'manual', exacto: true, motivoDelAnterior: null },
      }),
    },
  });

const linea = (moneda: string, montoCentavos: number): LineaRevisada =>
  ({ montoCentavos, fila: { documento: documentoSembrado({ moneda }) } }) as LineaRevisada;

const nota = (cuentaBancariaId: string, cambios: Record<string, unknown> = {}): PeticionDePago =>
  ({ forma: 'nota_de_debito', proveedorId: 'p', cuentaBancariaId, aplicaciones: [], ...cambios }) as PeticionDePago;

const resolver = (pedido: PeticionDePago, previas: LineaRevisada[]) =>
  resolutor().resolver(operador, { pedido, previas, fecha: FECHA });

describe('la moneda de un pago con nota de débito, cheque o tarjeta', () => {
  it('en quetzales no consulta tipos y espera quetzales de Bancos', async () => {
    const { moneda, orden } = await resolver(nota('en-gtq'), [linea('GTQ', 10_000)]);

    expect(moneda).toMatchObject({ moneda: 'GTQ', tipoDeCambio: '1', montoEnQuetzalesCentavos: 10_000 });
    expect(orden).toEqual({ monedaEsperada: 'GTQ' });
  });

  it('con la misma moneda extranjera usa la referencia de la fecha y no manda nada acordado', async () => {
    const { moneda, orden } = await resolver(nota('en-usd'), [linea('USD', 10_000)]);

    expect(moneda).toMatchObject({ moneda: 'USD', tipoDeCambio: '7.5', montoEnQuetzalesCentavos: 75_000 });
    expect(orden).toEqual({ monedaEsperada: 'USD' });
  });

  it('con un cheque encuentra la cuenta por su chequera', async () => {
    const pedido = { forma: 'cheque', proveedorId: 'p', chequeraId: 'q-usd', aplicaciones: [] } as PeticionDePago;

    const { moneda } = await resolver(pedido, [linea('USD', 10_000)]);

    expect(moneda.moneda).toBe('USD');
  });

  it('deuda extranjera y cuenta en quetzales: usa el tipo acordado y conserva la referencia', async () => {
    const { moneda, orden } = await resolver(nota('en-gtq', { tipoDeCambio: '7.7' }), [linea('USD', 10_000)]);

    expect(moneda).toMatchObject({ tipoDeCambio: '7.7', tipoDeReferencia: '7.5', montoPagadoCentavos: 77_000 });
    expect(orden).toEqual({ monedaEsperada: 'GTQ' });
  });

  it('deuda en quetzales y cuenta extranjera: le dice a Bancos el tipo y los quetzales acordados', async () => {
    const { moneda, orden } = await resolver(nota('en-usd', { tipoDeCambio: '7.6' }), [linea('GTQ', 76_000)]);

    expect(moneda).toMatchObject({ montoPagadoCentavos: 10_000, montoEnQuetzalesCentavos: 76_000 });
    expect(orden).toEqual({ monedaEsperada: 'USD', tipoDeCambio: '7.6', montoEnQuetzalesCentavos: 76_000 });
  });

  it('sin tipo escrito, el cruce usa la referencia', async () => {
    const { moneda } = await resolver(nota('en-gtq'), [linea('USD', 10_000)]);

    expect(moneda).toMatchObject({ tipoDeCambio: '7.5', montoPagadoCentavos: 75_000 });
  });

  it('rechaza cargos de dos monedas y un tipo escrito en la misma moneda', async () => {
    await expect(resolver(nota('en-usd'), [linea('USD', 1), linea('GTQ', 1)])).rejects.toThrow(
      MonedasMezcladasEnElPago,
    );
    await expect(resolver(nota('en-usd', { tipoDeCambio: '7.7' }), [linea('USD', 1)])).rejects.toThrow(
      TipoDeCambioDelPagoNoEditable,
    );
  });

  it('una deuda extranjera con tarjeta en quetzales se rechaza si la empresa apagó U-4', async () => {
    const tarjeta = nota('en-gtq', { forma: 'tarjeta', tipoDeCambio: '7.7' });
    tarjetaEnQuetzales = false;

    await expect(resolver(tarjeta, [linea('USD', 10_000)])).rejects.toThrow(TarjetaEnQuetzalesNoPermitida);
    await expect(resolver(nota('en-gtq', { tipoDeCambio: '7.7' }), [linea('USD', 10_000)])).resolves.toBeTruthy();

    tarjetaEnQuetzales = true;
    await expect(resolver(tarjeta, [linea('USD', 10_000)])).resolves.toBeTruthy();
  });

  it('si Bancos no ofrece la cuenta, supone la moneda de los cargos y deja que Bancos la rechace', async () => {
    const { moneda } = await resolver(nota('ajena'), [linea('USD', 10_000)]);

    expect(moneda.moneda).toBe('USD');
  });
});

describe('con el movimiento ya creado en Bancos', () => {
  const movimiento = (montoEnQuetzalesCentavos: number): MovimientoCreado => ({
    movimientoId: 'm',
    cuentaBancariaId: 'en-usd',
    numero: 1,
    avisos: [],
    moneda: { moneda: 'USD', tipoDeCambio: '7.51', montoEnQuetzalesCentavos },
  });

  it('en la misma moneda extranjera el pago guarda el tipo y el equivalente que fijó Bancos', async () => {
    const plan = await resolver(nota('en-usd'), [linea('USD', 10_000)]);

    const moneda = resolutor().conMovimiento(plan, movimiento(75_100));

    expect(moneda).toMatchObject({ tipoDeCambio: '7.51', montoEnQuetzalesCentavos: 75_100 });
    expect(moneda.lineas[0]).toEqual({ montoPagadoCentavos: 10_000, montoEnQuetzalesCentavos: 75_100 });
  });

  it('en un cruce no cambia nada: el tipo es el acordado', async () => {
    const plan = await resolver(nota('en-usd', { tipoDeCambio: '7.6' }), [linea('GTQ', 76_000)]);

    expect(resolutor().conMovimiento(plan, movimiento(76_000))).toBe(plan.moneda);
  });
});
