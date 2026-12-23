import { nextTick, ref, type Ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Ciclo } from '../../servicios/ciclos.api';
import { faltaParaConfirmar } from './confirmacion-del-cierre';
import { cierreNuevo, type EdicionDeCierre } from './edicion-de-cierre';
import { usarPropuestaDeCierre } from './usar-propuesta-de-cierre';

const proponer = vi.hoisted(() => vi.fn());
vi.mock('../../servicios/cierres.api', () => ({ apiCierres: { proponer } }));

const ciclo = ref({ id: 'ci1' } as Ciclo);
const propuesta = { fecha: '2026-11-30', avisos: [], ajustesDeRenta: [], preciosDeReferencia: [] };

beforeEach(() => {
  vi.useFakeTimers();
  proponer.mockReset().mockResolvedValue(propuesta);
});
afterEach(() => vi.useRealTimers());

describe('la propuesta del cierre al abrir la ventana', () => {
  it('pide una sola propuesta aunque abrir reemplace la edición', async () => {
    const edicion = ref<EdicionDeCierre>({ ...cierreNuevo('2026-11-30'), abierta: false });
    const calculo = usarPropuestaDeCierre(ciclo, edicion);

    edicion.value = cierreNuevo('2026-11-30');
    calculo.pedirAlAbrir();
    await nextTick();
    await vi.advanceTimersByTimeAsync(2_000);

    expect(proponer).toHaveBeenCalledTimes(1);
    expect(calculo.calculando.value).toBe(false);
  });

  it('un cambio del operador después de abrir sí recalcula', async () => {
    const edicion = ref<EdicionDeCierre>({ ...cierreNuevo('2026-11-30'), abierta: false });
    const calculo = usarPropuestaDeCierre(ciclo, edicion);
    edicion.value = cierreNuevo('2026-11-30');
    calculo.pedirAlAbrir();
    await nextTick();
    await vi.advanceTimersByTimeAsync(2_000);

    edicion.value.fecha = '2026-11-15';
    await nextTick();
    await vi.advanceTimersByTimeAsync(600);

    expect(proponer).toHaveBeenCalledTimes(2);
  });

  it('reintentar vuelve a pedir la propuesta después de un fallo de la red', async () => {
    proponer.mockRejectedValueOnce(new Error('Sin conexión.'));
    const edicion = ref<EdicionDeCierre>({ ...cierreNuevo('2026-11-30'), abierta: false });
    const calculo = usarPropuestaDeCierre(ciclo, edicion);
    edicion.value = cierreNuevo('2026-11-30');
    calculo.pedirAlAbrir();
    await vi.advanceTimersByTimeAsync(10);
    expect(calculo.falloDeLaPropuesta.value).toBe('Sin conexión.');

    await calculo.pedir();

    expect(calculo.falloDeLaPropuesta.value).toBe('');
    expect(calculo.propuesta.value).not.toBeNull();
  });
});

describe('una renta que se baja al cerrar', () => {
  const ajuste = { contratoId: 'k1', sentido: 'devengar', cantidadPropuesta: '5', arrendante: 'Dueño' };
  const conRenta = { ...propuesta, ajustesDeRenta: [ajuste] };

  async function abierta() {
    proponer.mockResolvedValue(conRenta);
    const edicion = ref<EdicionDeCierre>({ ...cierreNuevo('2026-11-30'), abierta: false });
    const calculo = usarPropuestaDeCierre(ciclo, edicion);
    edicion.value = cierreNuevo('2026-11-30');
    calculo.pedirAlAbrir();
    await vi.advanceTimersByTimeAsync(10);
    return { edicion, calculo };
  }
  const estado = ({ edicion, calculo }: Awaited<ReturnType<typeof abierta>>) => ({
    ...{ edicion: edicion.value, propuesta: calculo.propuesta.value },
    ...{ calculadaPara: calculo.calculadaPara.value, ocupado: calculo.calculando.value },
  });
  async function escribir(edicion: Ref<EdicionDeCierre>, cantidad: string, motivo: string) {
    edicion.value.ajustes.k1 = { cantidad, valorUnitario: '', motivo };
    await nextTick();
    await vi.advanceTimersByTimeAsync(600);
  }

  it('sin motivo todavía no manda la rebaja y conserva la renta a la vista; con él ya se puede cerrar', async () => {
    const ventana = await abierta();

    await escribir(ventana.edicion, '0', '');

    expect(proponer).toHaveBeenLastCalledWith('ci1', { fecha: '2026-11-30' });
    expect(ventana.calculo.propuesta.value?.ajustesDeRenta).toHaveLength(1);
    expect(ventana.calculo.vigente.value).toBe(false);
    expect(faltaParaConfirmar(estado(ventana))).toMatch(/por qué baja/);

    await escribir(ventana.edicion, '0', 'Se perdonó la renta');

    expect(proponer).toHaveBeenLastCalledWith('ci1', {
      fecha: '2026-11-30',
      ajustesDeRenta: [{ contratoId: 'k1', cantidad: '0', motivo: 'Se perdonó la renta' }],
    });
    expect(ventana.calculo.vigente.value).toBe(true);
    expect(faltaParaConfirmar(estado(ventana))).toBeNull();
  });

  it('si el cálculo falla, la renta sigue a la vista para corregirla y no se puede confirmar', async () => {
    const ventana = await abierta();
    proponer.mockRejectedValueOnce(new Error('La renta por anotar no puede pasar del tope.'));

    await escribir(ventana.edicion, '9', '');

    expect(ventana.calculo.falloDeLaPropuesta.value).toMatch(/tope/);
    expect(ventana.calculo.propuesta.value?.ajustesDeRenta).toHaveLength(1);
    expect(ventana.calculo.vigente.value).toBe(false);
  });
});
