import { describe, expect, it } from 'vitest';
import type {
  ConsultasDeMonedaExtranjera,
  ConversionDelRango,
  HechosDeCuentaExtranjera,
} from '../../puertos/consultas-de-moneda-extranjera.js';
import { ResponderOperacionesConTipoPorRevisarDeBancos } from './responder-operaciones-con-tipo-por-revisar.js';
import { ResponderPartidasEnMonedaExtranjeraDeBancos } from './responder-partidas-en-moneda-extranjera.js';

const RANGO = { desde: '2026-12-01', hasta: '2026-12-31' };

const cuenta = (cambios: Partial<HechosDeCuentaExtranjera> = {}): HechosDeCuentaExtranjera => ({
  cuentaBancariaId: 'c-1',
  nombre: 'Dólares',
  moneda: 'USD',
  fechaDelPrimerMovimiento: '2026-11-10',
  saldoAlInicioCentavos: 100_000,
  saldoAlFinalCentavos: 90_000,
  movimientosEnQuetzalesCentavos: -75_000,
  valorEnQuetzalesCentavos: 690_000,
  movimientosDelRango: 1,
  ...cambios,
});

const conversion = (cambios: Partial<ConversionDelRango> = {}): ConversionDelRango => ({
  transferenciaId: 't-1',
  fecha: '2026-12-05',
  numero: 3,
  monedaOrigen: 'USD',
  monedaDestino: 'GTQ',
  montoOrigenCentavos: 10_000,
  valorDeSalidaEnQuetzalesCentavos: 75_000,
  diferencialEnQuetzalesCentavos: 1_000,
  ...cambios,
});

const consultas = (hechos: {
  cuentas?: HechosDeCuentaExtranjera[];
  conversiones?: ConversionDelRango[];
}): ConsultasDeMonedaExtranjera => ({
  cuentas: async () => hechos.cuentas ?? [],
  conversiones: async () => hechos.conversiones ?? [],
  movimientosConTipoDeReferencia: async () => [
    {
      movimientoId: 'm-1',
      cuentaBancariaId: 'c-1',
      tipo: 'cheque',
      fecha: '2026-12-02',
      moneda: 'USD',
      fechaDelTipoDeCambio: '2026-11-30',
      tipoDeCambio: '7.60000000',
      montoCentavos: 5_000,
      montoEnQuetzalesCentavos: 38_000,
      referencia: null,
    },
  ],
});

describe('responder partidas en moneda extranjera de Bancos', () => {
  it('la cuenta con saldo es un fondo activo y no calcula nada', async () => {
    const { partidas } = await new ResponderPartidasEnMonedaExtranjeraDeBancos(
      consultas({ cuentas: [cuenta()] }),
    ).ejecutar(RANGO);

    expect(partidas).toHaveLength(1);
    expect(partidas[0]).toMatchObject({
      modulo: 'bancos',
      registroId: 'c-1',
      forma: 'fondo',
      sentido: 'activo',
      naturaleza: 'cuenta_bancaria',
      fechaDeOrigen: '2026-11-10',
      saldoAlInicioCentavos: 100_000,
      saldoAlFinalCentavos: 90_000,
      movimientosEnQuetzalesCentavos: -75_000,
      valorOriginalEnQuetzalesCentavos: 690_000,
    });
    expect(partidas[0]).not.toHaveProperty('diferencialCentavos');
  });

  it('una cuenta saldada y sin movimientos en el rango, o sin ningún movimiento, no sale', async () => {
    const vacia = cuenta({ saldoAlInicioCentavos: 0, saldoAlFinalCentavos: 0, movimientosDelRango: 0 });
    const sinHistoria = cuenta({ cuentaBancariaId: 'c-2', fechaDelPrimerMovimiento: null });

    const { partidas } = await new ResponderPartidasEnMonedaExtranjeraDeBancos(
      consultas({ cuentas: [vacia, sinHistoria] }),
    ).ejecutar(RANGO);

    expect(partidas).toEqual([]);
  });

  it('una cuenta que se vació en el mes sí sale (hubo movimientos)', async () => {
    const vaciada = cuenta({ saldoAlFinalCentavos: 0 });

    const { partidas } = await new ResponderPartidasEnMonedaExtranjeraDeBancos(
      consultas({ cuentas: [vaciada] }),
    ).ejecutar(RANGO);

    expect(partidas).toHaveLength(1);
  });

  it('la conversión es un realizado puntual en la moneda extranjera; sin diferencial no se informa', async () => {
    const { partidas } = await new ResponderPartidasEnMonedaExtranjeraDeBancos(
      consultas({
        conversiones: [
          conversion(),
          conversion({ transferenciaId: 't-2', monedaOrigen: 'GTQ', monedaDestino: 'EUR' }),
          conversion({ transferenciaId: 't-3', diferencialEnQuetzalesCentavos: 0 }),
        ],
      }),
    ).ejecutar(RANGO);

    expect(partidas.map(({ registroId, moneda }) => [registroId, moneda])).toEqual([
      ['t-1', 'USD'],
      ['t-2', 'EUR'],
    ]);
    expect(partidas[0]).toMatchObject({
      naturaleza: 'conversion',
      forma: 'realizado',
      descripcion: 'Transferencia n.º 3 de USD a GTQ',
      diferencialCentavos: 1_000,
      valorOriginalEnQuetzalesCentavos: 75_000,
      saldoAlFinalCentavos: 0,
    });
  });
});

describe('responder operaciones con tipo por revisar de Bancos', () => {
  it('describe cada movimiento con tipo de referencia', async () => {
    const { operaciones } = await new ResponderOperacionesConTipoPorRevisarDeBancos(consultas({})).ejecutar(RANGO);

    expect(operaciones).toEqual([
      {
        modulo: 'bancos',
        recurso: 'bancos.movimientos',
        registroId: 'm-1',
        descripcion: 'Cheque',
        ruta: '/bancos/cuentas-bancarias/c-1',
        moneda: 'USD',
        fecha: '2026-12-02',
        fechaDelTipoDeCambio: '2026-11-30',
        tipoDeCambio: '7.60000000',
        montoEnMonedaCentavos: 5_000,
        montoEnQuetzalesCentavos: 38_000,
      },
    ]);
  });
});
