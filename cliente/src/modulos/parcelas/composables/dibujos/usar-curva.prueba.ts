import { createPinia, setActivePinia } from 'pinia';
import { computed, shallowRef } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { Posicion } from '../../servicios/dibujos.api';
import { caminataNueva, marcar, type Caminata } from './caminata';
import type { Lectura } from './captura';
import { desproyectar, proyectar } from './proyeccion';
import { posicionDe } from './curva';
import { usarCurva } from './usar-curva';

const ORIGEN = proyectar('gtm', [-90.5, 14.6]);
const en = (x: number, y: number): Posicion => desproyectar('gtm', { x: ORIGEN.x + x, y: ORIGEN.y + y });
const lectura = (x: number, y: number, precisionM = 5): Lectura => {
  const [longitud, latitud] = en(x, y);
  return { longitud, latitud, precisionM };
};

function preparar() {
  const caminata = shallowRef<Caminata>(marcar(caminataNueva(), { posicion: en(0, 0), precisionM: 5, lecturas: 20 }));
  const curva = usarCurva({ caminata, cambiar: (nueva) => (caminata.value = nueva) });
  curva.empezar();
  const leer = (segundos: number, x: number, precisionM = 5) => {
    vi.advanceTimersByTime(segundos * 1000);
    curva.leer(lectura(x, 0, precisionM), false);
  };
  return { caminata, curva, leer };
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.useFakeTimers();
});
afterEach(() => void vi.useRealTimers());

describe('usarCurva', () => {
  it('un rato de lecturas inservibles es un corte aunque lleguen cada segundo', () => {
    const { caminata, leer } = preparar();
    leer(1, 20);
    for (let i = 0; i < 12; i++) leer(1, 30 + i * 5, 45);
    leer(1, 100);

    expect(caminata.value.curva).toMatchObject({ estado: 'cortada', puntos: [posicionDe(lectura(20, 0))] });
  });

  it('tras una pausa, una lectura mala no consume el corte', () => {
    const { caminata, curva, leer } = preparar();
    leer(1, 20);
    curva.perderElHilo();
    leer(1, 60, 45);
    leer(1, 80);

    expect(caminata.value.curva?.estado).toBe('cortada');
  });

  it('la distancia para volver baja al caminar y estando lejos pregunta antes de unir', async () => {
    const { caminata, curva, leer } = preparar();
    leer(1, 20);
    leer(20, 100);
    curva.volverAlUltimo();
    leer(1, 100);
    const distancia = computed(curva.distanciaAlUltimo);
    expect(distancia.value).toBe(80);

    const confirmar = vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(false);
    await curva.yaEstoyAhi();
    expect(caminata.value.curva?.estado).toBe('regresando');

    leer(1, 25);
    expect(distancia.value).toBe(5);
    await curva.yaEstoyAhi();
    expect(confirmar).toHaveBeenCalledTimes(1);
    expect(caminata.value.curva?.estado).toBe('grabando');
  });
});
