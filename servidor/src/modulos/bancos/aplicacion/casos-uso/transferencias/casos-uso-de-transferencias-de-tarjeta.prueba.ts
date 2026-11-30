import { beforeEach, describe, expect, it } from 'vitest';
import { ConceptoDeTransferenciaNoAplica, TransferenciaEntreTarjetas } from '../../../dominio/errores-de-tarjeta.js';
import { ConceptoDeSistemaNoSeElige, ConceptoIncompatible } from '../../../dominio/errores-de-conceptos.js';
import {
  CONCEPTO_DE_CREDITO,
  CONCEPTO_DE_DEBITO,
  CONCEPTO_GENERAL,
  CONCEPTO_TRANSFERENCIA,
  idDeSistema,
} from '../../../pruebas/conceptos-de-prueba.js';
import { CODIGO_DE_LIMITE_DE_TARJETA } from '../../aviso-de-limite-de-tarjeta.js';
import { armarEntorno, DESTINO, operador, ORIGEN, solicitud } from './soporte-de-pruebas-de-transferencias.js';

const PAGO = idDeSistema('pago_de_tarjeta_de_credito');
const ADELANTO = idDeSistema('adelanto_de_tarjeta_de_credito');

let casos: Awaited<ReturnType<typeof armarEntorno>>;

/** ORIGEN es la cuenta monetaria con 1,000.00; DESTINO, una tarjeta de crédito con límite de 500.00. */
beforeEach(async () => {
  casos = await armarEntorno();
  casos.movimientos.tarjetas.set(DESTINO, '500.00');
});

async function conceptosDe(transferenciaId: string) {
  const notas = (await casos.movimientos.listar({})).filter((n) => n.transferenciaId === transferenciaId);
  return {
    debito: notas.find((n) => n.tipo === 'debito')?.conceptoId,
    credito: notas.find((n) => n.tipo === 'credito')?.conceptoId,
  };
}

describe('pagar una tarjeta de crédito (monetaria → tarjeta)', () => {
  it('sin elegir concepto propone «Pago de tarjetas de crédito» en las dos patas', async () => {
    const registrada = await casos.registrar.ejecutar(operador, solicitud());

    expect(registrada.conceptoId).toBe(PAGO);
    expect(await conceptosDe(registrada.id)).toEqual({ debito: PAGO, credito: PAGO });
  });

  it('la pata de la monetaria lleva el concepto elegido y la de la tarjeta, el de pago', async () => {
    const registrada = await casos.registrar.ejecutar(operador, solicitud({ conceptoId: CONCEPTO_DE_DEBITO }));

    expect(registrada.conceptoId).toBe(CONCEPTO_DE_DEBITO);
    expect(await conceptosDe(registrada.id)).toEqual({ debito: CONCEPTO_DE_DEBITO, credito: PAGO });
  });

  it('el saldo de la tarjeta sube hacia cero y el de la monetaria baja', async () => {
    await casos.registrar.ejecutar(operador, solicitud({ monto: '250.00' }));

    expect(await casos.movimientos.saldoDe(ORIGEN)).toBe('750.00');
    expect(await casos.movimientos.saldoDe(DESTINO)).toBe('250.00');
  });

  it('no acepta un concepto de crédito en la pata que sale de la cuenta monetaria', async () => {
    const pago = casos.registrar.ejecutar(operador, solicitud({ conceptoId: CONCEPTO_DE_CREDITO }));

    await expect(pago).rejects.toThrow(ConceptoIncompatible);
  });

  it('no acepta cualquier concepto de sistema', async () => {
    const pago = casos.registrar.ejecutar(operador, solicitud({ conceptoId: CONCEPTO_TRANSFERENCIA }));

    await expect(pago).rejects.toThrow(ConceptoDeSistemaNoSeElige);
  });

  it('no acepta «Adelantos de efectivo» al pagar una tarjeta', async () => {
    const pago = casos.registrar.ejecutar(operador, solicitud({ conceptoId: ADELANTO }));

    await expect(pago).rejects.toThrow(ConceptoDeSistemaNoSeElige);
  });
});

describe('un adelanto de efectivo (tarjeta → monetaria)', () => {
  const adelanto = (cambios = {}) => solicitud({ cuentaOrigenId: DESTINO, cuentaDestinoId: ORIGEN, ...cambios });

  it('propone «Adelantos de efectivo» y la tarjeta queda debiendo', async () => {
    const registrada = await casos.registrar.ejecutar(operador, adelanto({ monto: '200.00' }));

    expect(await conceptosDe(registrada.id)).toEqual({ debito: ADELANTO, credito: ADELANTO });
    expect(await casos.movimientos.saldoDe(DESTINO)).toBe('-200.00');
    expect(registrada.avisos).toBeUndefined();
  });

  it('avisa si el adelanto pasa el límite de la tarjeta, pero lo registra', async () => {
    const registrada = await casos.registrar.ejecutar(operador, adelanto({ monto: '600.00' }));

    expect(registrada.avisos).toEqual([expect.objectContaining({ codigo: CODIGO_DE_LIMITE_DE_TARJETA })]);
    expect(await casos.movimientos.saldoDe(DESTINO)).toBe('-600.00');
  });

  it('el concepto elegido lo llevan las dos patas', async () => {
    const registrada = await casos.registrar.ejecutar(operador, adelanto({ conceptoId: CONCEPTO_GENERAL }));

    expect(await conceptosDe(registrada.id)).toEqual({ debito: CONCEPTO_GENERAL, credito: CONCEPTO_GENERAL });
  });

  it('un concepto solo de crédito no sirve: la pata de la tarjeta es un débito con el mismo concepto', async () => {
    const registro = casos.registrar.ejecutar(operador, adelanto({ conceptoId: CONCEPTO_DE_CREDITO }));

    await expect(registro).rejects.toThrow(ConceptoIncompatible);
  });

  it('no acepta «Pago de tarjetas de crédito» al recibir un adelanto', async () => {
    const registro = casos.registrar.ejecutar(operador, adelanto({ conceptoId: PAGO }));

    await expect(registro).rejects.toThrow(ConceptoDeSistemaNoSeElige);
  });
});

describe('transferencias sin tarjeta o entre tarjetas', () => {
  it('entre dos cuentas de depósito sigue siendo «Transferencia», sin concepto guardado', async () => {
    casos.movimientos.tarjetas.clear();

    const registrada = await casos.registrar.ejecutar(operador, solicitud());

    expect(registrada.conceptoId).toBeNull();
    expect(await conceptosDe(registrada.id)).toEqual({
      debito: CONCEPTO_TRANSFERENCIA,
      credito: CONCEPTO_TRANSFERENCIA,
    });
  });

  it('elegir concepto entre dos cuentas de depósito se rechaza', async () => {
    casos.movimientos.tarjetas.clear();

    const registro = casos.registrar.ejecutar(operador, solicitud({ conceptoId: CONCEPTO_DE_DEBITO }));

    await expect(registro).rejects.toThrow(ConceptoDeTransferenciaNoAplica);
  });

  it('entre dos tarjetas se rechaza', async () => {
    casos.movimientos.tarjetas.set(ORIGEN, null);

    await expect(casos.registrar.ejecutar(operador, solicitud())).rejects.toThrow(TransferenciaEntreTarjetas);
  });

  it('anular el pago de la tarjeta deja los dos inversos con los conceptos de sus originales', async () => {
    const registrada = await casos.registrar.ejecutar(operador, solicitud({ conceptoId: CONCEPTO_DE_DEBITO }));

    await casos.anular.ejecutar(operador, { transferenciaId: registrada.id, motivo: 'Error' });

    const inversos = (await casos.movimientos.listar({})).filter((n) => n.revierteAId !== null);
    expect(inversos.map((n) => n.conceptoId).sort()).toEqual([CONCEPTO_DE_DEBITO, PAGO].sort());
  });
});
