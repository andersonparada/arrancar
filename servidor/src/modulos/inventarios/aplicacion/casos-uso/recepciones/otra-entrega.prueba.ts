import { beforeEach, describe, expect, it } from 'vitest';
import { EscenarioDeRecepciones } from '../../../pruebas/escenario-de-recepciones.js';
import { HayEntradasSinFactura } from './errores.js';

let e: EscenarioDeRecepciones;

beforeEach(() => {
  e = new EscenarioDeRecepciones();
  e.factura('f', 100_000n, { enPuente: true });
});

const recibir = (motivoDeOtraEntrega?: string) => e.recibir([e.renglon('f', '10', '1000.00')], { motivoDeOtraEntrega });

describe('«Recibir» con una entrada sin factura del mismo artículo (MLL-B3)', () => {
  it('sin entradas sin factura no pide nada ni cambia las observaciones', async () => {
    const [documento] = await recibir();

    expect(documento!.observaciones).toBeNull();
  });

  it('pide confirmar que es otra entrega', async () => {
    e.entradasSinFactura = ['Entrada sin factura 1'];

    await expect(recibir()).rejects.toThrow(HayEntradasSinFactura);
    await expect(recibir('   ')).rejects.toThrow(HayEntradasSinFactura);
  });

  it('con el motivo recibe y lo deja escrito', async () => {
    e.entradasSinFactura = ['Entrada sin factura 1'];

    const [documento] = await recibir('segundo viaje');

    expect(documento!.observaciones).toBe('Es otra entrega: segundo viaje');
  });
});
