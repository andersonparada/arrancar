import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, effectScope, nextTick, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiPresupuestos, type Renglon } from '../../servicios/presupuestos.api';
import { filasDe } from './filas';
import { renglonDePrueba } from './renglon.soporte';
import { usarCaptura } from './usar-captura';
import { usarGuardados } from './usar-guardados';

const MESES = ['2027-01-01', '2027-02-01'];
const linea = (montos: string[]) =>
  montos.map((monto, i) => renglonDePrueba({ id: `r${i}`, mes: MESES[i]!, monto, montoVigente: monto }));

function montar() {
  const datos = ref<{ meses: string[]; renglones: Renglon[] }>({ meses: [...MESES], renglones: linea(['500', '500']) });
  const guardados = usarGuardados();
  const captura = effectScope().run(() =>
    usarCaptura({
      presupuestoId: 'p1',
      meses: computed(() => [...datos.value.meses]),
      renglones: computed(() => datos.value.renglones),
      guardados,
      recargar: async () => {},
      alDia: async () => true,
    }),
  )!;
  const recargar = async (renglones = datos.value.renglones) => {
    datos.value = { meses: [...MESES], renglones: [...renglones] };
    await nextTick();
  };
  const cambiar = () => captura.cambiar(filasDe(datos.value.renglones)[0]!);
  return { ...captura, guardados, recargar, cambiar };
}

beforeEach(() => setActivePinia(createPinia()));
afterEach(() => vi.restoreAllMocks());

describe('usarCaptura al recargar la ficha', () => {
  it('con los mismos meses no borra lo escrito', async () => {
    const { captura, recargar } = montar();
    Object.assign(captura.value, { rubroId: 'luz', monto: '75' });

    await recargar();

    expect(captura.value).toMatchObject({ rubroId: 'luz', monto: '75' });
  });

  it('«Cambiar» sigue abierto si su línea no cambió', async () => {
    const { captura, cambiando, cambiar, recargar } = montar();
    cambiar();
    captura.value.descripcion = 'bodega';

    await recargar();

    expect(cambiando.value).toBe(true);
    expect(captura.value.descripcion).toBe('bodega');
  });

  it('sin nada escrito, toma los montos nuevos de la línea', async () => {
    const { captura, cambiar, recargar } = montar();
    cambiar();

    await recargar(linea(['700', '700']));

    expect(captura.value).toMatchObject({ monto: '700', reemplaza: ['r0', 'r1'] });
  });

  it('si la línea cambió y ya no se puede recargar, sale de «Cambiar» y lo dice', async () => {
    const { cambiando, cambiar, recargar } = montar();
    cambiar();

    await recargar(linea(['500', '900']));

    expect(cambiando.value).toBe(false);
    expect(usarAvisos().avisos).toHaveLength(1);
  });

  it('«Guardar cambio» espera la casilla pendiente y no pisa su corrección', async () => {
    const lote = vi.spyOn(apiPresupuestos, 'lote');
    const { captura, cambiar, guardar, guardados, recargar } = montar();
    cambiar();
    captura.value.monto = '600';
    void guardados.encolar(async () => {
      await recargar(linea(['500', '900']));
      return true;
    });

    await guardar();

    expect(lote).not.toHaveBeenCalled();
  });
});

describe('«Agregar» sin respuesta', () => {
  const claves = () => vi.spyOn(apiPresupuestos, 'lote').mockRejectedValue(new Error('No hay conexión'));
  const enviada = (lote: ReturnType<typeof claves>, i: number) => lote.mock.calls[i]![1].claveDeIdempotencia;

  it('repetir lo mismo lleva la misma clave; si cambia o ya entró, otra', async () => {
    const lote = claves();
    const { captura, guardar } = montar();
    Object.assign(captura.value, { rubroId: 'luz', monto: '75' });

    await guardar();
    await guardar();
    lote.mockResolvedValueOnce({} as never);
    await guardar();
    Object.assign(captura.value, { rubroId: 'luz', monto: '75' });
    await guardar();

    expect(enviada(lote, 0)).toBeTruthy();
    expect([enviada(lote, 1), enviada(lote, 2)]).toEqual([enviada(lote, 0), enviada(lote, 0)]);
    expect(enviada(lote, 3)).not.toBe(enviada(lote, 0));
  });
});
