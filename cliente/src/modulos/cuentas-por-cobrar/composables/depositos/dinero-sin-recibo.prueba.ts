import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { nextTick, ref } from 'vue';
import { cuentasDelDeposito } from './cuentas-del-deposito';
import { ayudaDelDineroSinRecibo, montoDeDepositarTodo } from './dinero-sin-recibo';
import { contextoDelDeposito, edicionInicialDeDeposito } from './edicion-de-deposito';
import { usarSumas } from './usar-sumas-del-deposito';

const recibos = [{ cobroId: 'a', monto: '3520.00' }] as never;
const pedirTope = async () => ({ montoSinRecibo: '3000.00' });

describe('el dinero sin recibo del depósito', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('empieza vacío, también al cambiar la fecha, y se depositan solo los recibos marcados', async () => {
    const edicion = ref(edicionInicialDeDeposito());
    const sumas = usarSumas({ value: recibos }, { edicion, abierta: ref(true) }, { pedirTope, tope: ref(null) });
    edicion.value.cobroIds = ['a'];

    await sumas.leerTope();
    edicion.value.fecha = '2027-02-05';
    await nextTick();

    expect(edicion.value.montoSinRecibo).toBe('');
    expect(sumas.tope.value).toBe(300000);
    expect(cuentasDelDeposito(edicion.value, contextoDelDeposito(recibos, ['a'], 300000)).totalCentavos).toBe(352000);
  });

  it('dice cuánto hay guardado y ofrece depositarlo todo', () => {
    expect(ayudaDelDineroSinRecibo(300000, false)).toMatch(/^Hay .*3,000\.00 guardados sin recibo\. Escriba solo/);
    expect(montoDeDepositarTodo(300000, false)).toBe('3000.00');
  });

  it('al corregir o sin nada guardado no se ofrece', () => {
    expect(montoDeDepositarTodo(300000, true)).toBeNull();
    expect(montoDeDepositarTodo(0, false)).toBeNull();
    expect(montoDeDepositarTodo(null, false)).toBeNull();
    expect(ayudaDelDineroSinRecibo(300000, true)).toContain('Puede bajarlo.');
  });
});
