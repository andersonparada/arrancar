import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { nextTick, ref } from 'vue';
import { cuentasDelDeposito } from './cuentas-del-deposito';
import { avisoSobreElTope, ayudaDelDineroSinRecibo, montoDeDepositarTodo } from './dinero-sin-recibo';
import { contextoDelDeposito, edicionInicialDeDeposito } from './edicion-de-deposito';
import { usarSumas } from './usar-sumas-del-deposito';

const HOY = { fecha: '', hoy: '2027-03-02' };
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
    expect(ayudaDelDineroSinRecibo(300000, false, HOY)).toMatch(/^Hay .*3,000\.00 guardados sin recibo\. Escriba solo/);
    expect(montoDeDepositarTodo(300000, false)).toBe('3000.00');
  });

  it('al corregir o sin nada guardado no se ofrece', () => {
    expect(montoDeDepositarTodo(300000, true)).toBeNull();
    expect(montoDeDepositarTodo(0, false)).toBeNull();
    expect(montoDeDepositarTodo(null, false)).toBeNull();
    expect(ayudaDelDineroSinRecibo(300000, true, HOY)).toContain('Puede bajarlo.');
  });

  it('con una fecha anterior dice cuánto se puede depositar con ella, sin afirmar el saldo de ese día', () => {
    const antes = { fecha: '2027-02-15', hoy: '2027-03-02' };

    expect(ayudaDelDineroSinRecibo(0, false, antes)).toMatch(/^Con fecha 15\/02\/2027 no puede depositar/);
    expect(ayudaDelDineroSinRecibo(20000, false, antes)).toMatch(
      /^Con fecha 15\/02\/2027 puede depositar hasta .*200\.00/,
    );
    expect(ayudaDelDineroSinRecibo(0, true, antes)).toMatch(/^Con fecha 15\/02\/2027 puede depositar hasta/);
    expect(avisoSobreElTope(100000, antes)).toContain('más de lo que puede depositar con fecha 15/02/2027');
    expect(avisoSobreElTope(100000, { ...antes, fecha: antes.hoy })).toContain('más de lo que hay hoy');
    expect(avisoSobreElTope(100000, HOY)).toBeNull();
    expect(avisoSobreElTope(0, antes)).toBeNull();
  });
});
