import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';
import { apiNovedades, type PagoPorRevisar } from '../../servicios/novedades.api';
import { pagoNuevo, pagoPorRevisar } from './edicion-de-pago-de-prestacion';
import { usarAvisosDelPago } from './usar-avisos-del-pago';

const completo = {
  ...pagoNuevo('2027-06-27'),
  trabajadorId: 't',
  conceptoId: 'c',
  monto: '1250.00',
  periodo: '2026-07-01',
};
const datos = pagoPorRevisar(completo, 'bono_14') as PagoPorRevisar;
const delPeriodo = [{ codigo: 'anticipo_de_prestacion' as const, texto: 'Es un anticipo.' }];

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('pagoPorRevisar', () => {
  it('solo con los datos completos y la ventana abierta', () => {
    expect(datos.monto).toBe('1250.00');
    expect(pagoPorRevisar({ ...completo, monto: '' }, 'bono_14')).toBeNull();
    expect(pagoPorRevisar({ ...completo, abierta: false }, 'bono_14')).toBeNull();
  });
});

describe('usarAvisosDelPago', () => {
  const montar = () => {
    const monto = ref('');
    const avisos = effectScope().run(() =>
      usarAvisosDelPago(
        () => (monto.value ? { planillaId: 'p', datos: { ...datos, monto: monto.value } } : null),
        ref(delPeriodo),
      ),
    )!;
    return { monto, avisos };
  };

  it('pregunta al terminar de escribir y muestra lo que responde el servidor', async () => {
    const pedir = vi
      .spyOn(apiNovedades, 'avisosDelPago')
      .mockResolvedValue([{ codigo: 'pago_de_prestacion_excede_lo_debido', mensaje: 'Pasa de lo ganado.' }]);
    const { monto, avisos } = montar();
    monto.value = '1';
    await nextTick();
    monto.value = '12';
    await nextTick();
    await vi.runAllTimersAsync();

    expect(pedir).toHaveBeenCalledTimes(1);
    expect(avisos.value).toEqual([{ codigo: 'pago_de_prestacion_excede_lo_debido', texto: 'Pasa de lo ganado.' }]);
  });

  it('si el servidor no responde, quedan los del período', async () => {
    vi.spyOn(apiNovedades, 'avisosDelPago').mockRejectedValue(new Error('sin red'));
    const { monto, avisos } = montar();
    monto.value = '5';
    await nextTick();
    await vi.runAllTimersAsync();

    expect(avisos.value).toEqual(delPeriodo);
  });
});
