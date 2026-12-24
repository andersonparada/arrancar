import { describe, expect, it } from 'vitest';
import { nextTick, ref } from 'vue';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { usarBloqueoDelPago } from './usar-bloqueo-del-pago';

const MOTIVO = 'Berta no tiene cuenta bancaria registrada. Pague en cheque o en efectivo, o registre su cuenta.';

const fallar = (codigo: string, mensaje: string) => () => Promise.reject(new ErrorApi(409, { codigo, mensaje }));

describe('el motivo del rechazo del pago (2F4)', () => {
  it('se queda para mostrarlo junto a «Pagar» y se borra al cambiar lo que se paga', async () => {
    const forma = ref('transferencia');
    const { rechazo, bloqueo, vigilar } = usarBloqueoDelPago(() => forma.value);
    await expect(vigilar(fallar('recibo_sin_cuenta_bancaria', MOTIVO))).rejects.toThrow();
    expect([rechazo.value, bloqueo.value]).toEqual([MOTIVO, null]);

    forma.value = 'cheques';
    await nextTick();
    expect(rechazo.value).toBeNull();
  });

  it('el de un embargo va arriba y no se repite junto al botón', async () => {
    const { rechazo, bloqueo, vigilar } = usarBloqueoDelPago(() => null);
    await expect(vigilar(fallar('finiquito_con_embargo_sin_considerar', 'Hay un embargo.'))).rejects.toThrow();
    expect([rechazo.value, bloqueo.value]).toEqual([null, 'Hay un embargo.']);
  });
});
