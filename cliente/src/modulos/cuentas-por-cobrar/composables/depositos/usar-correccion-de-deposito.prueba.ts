/** Al abrir «Corregir depósito», o al cambiarle la fecha, lo depositado sin recibo se conserva: solo cambia el tope. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { apiDepositosDeEfectivo } from '../../servicios/depositos-de-efectivo.api';
import type { DepositoConRecibos } from '../../servicios/tipos-de-depositos';
import { usarCorreccionDeDeposito } from './usar-correccion-de-deposito';

const deposito = (montoSinRecibo: string) =>
  ({
    ...{ id: 'd1', fecha: '2026-12-20', cuentaBancariaId: 'c1', estado: 'vigente', cobroIds: [], recibos: [] },
    ...{ montoSinRecibo, montoDepositado: montoSinRecibo, motivoDeExceso: null, motivoDeDiferencia: null },
    ...{ referencia: null, diferencia: '0.00' },
  }) as unknown as DepositoConRecibos;

const esperar = () => new Promise((resolver) => setTimeout(resolver));

async function abrirLaCorreccion(montoSinRecibo: string) {
  const ambito = effectScope();
  const ventana = ambito.run(() =>
    usarCorreccionDeDeposito(
      () => deposito(montoSinRecibo),
      () => {},
    ),
  )!;
  await ventana.abrir();
  await esperar();
  return { ventana, cerrar: () => ambito.stop() };
}

describe('lo depositado sin recibo al corregir', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.spyOn(apiDepositosDeEfectivo, 'pendientes').mockResolvedValue({ recibos: [] } as never);
  });
  afterEach(() => vi.restoreAllMocks());

  it.each(['150.00', '-20.00'])(
    'se propone el del depósito (%s), no el tope, también al cambiar la fecha',
    async (m0) => {
      const tope = vi.spyOn(apiDepositosDeEfectivo, 'topeDeCorreccion').mockResolvedValue({ montoSinRecibo: '200.00' });
      const { ventana, cerrar } = await abrirLaCorreccion(m0);
      // Lo negativo no se escribe en el campo.
      const escrito = m0.startsWith('-') ? '' : m0;
      expect(ventana.edicion.value.montoSinRecibo).toBe(escrito);
      expect(ventana.tope.value).toBe(20000);

      ventana.edicion.value.fecha = '2026-12-19';
      await esperar();
      expect(tope).toHaveBeenLastCalledWith('d1', '2026-12-19');
      expect(ventana.edicion.value.montoSinRecibo).toBe(escrito);
      cerrar();
    },
  );

  it('si no se puede leer el tope, no se borra', async () => {
    vi.spyOn(apiDepositosDeEfectivo, 'topeDeCorreccion').mockRejectedValue(new Error('sin conexión'));
    const { ventana, cerrar } = await abrirLaCorreccion('150.00');
    expect(ventana.edicion.value.montoSinRecibo).toBe('150.00');
    expect(ventana.tope.value).toBeNull();
    cerrar();
  });

  it('al cambiarlo, el monto depositado lo sigue, hasta que la persona escriba otro; al reabrir vuelve el del depósito', async () => {
    vi.spyOn(apiDepositosDeEfectivo, 'topeDeCorreccion').mockResolvedValue({ montoSinRecibo: '9000.00' });
    const { ventana, cerrar } = await abrirLaCorreccion('1000.00');

    for (const escrito of ['', '3', '30', '300', '3000']) ventana.edicion.value.montoSinRecibo = escrito;
    expect(ventana.edicion.value.montoDepositado).toBe('3000.00');
    expect(ventana.calculo.value.depositadoCentavos).toBe(300000);

    ventana.edicion.value.montoDepositado = '1200.00';
    ventana.edicion.value.montoSinRecibo = '5000';
    expect(ventana.edicion.value.montoDepositado).toBe('1200.00');

    await ventana.abrir();
    expect(ventana.edicion.value.montoDepositado).toBe('1000.00');
    ventana.edicion.value.montoSinRecibo = '1500';
    expect(ventana.edicion.value.montoDepositado).toBe('1500.00');
    cerrar();
  });
});
