import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick, ref, shallowRef } from 'vue';
import { enfocarElCierre, usarIrAlCierre } from './ir-al-cierre';

const elemento = () => ({ scrollIntoView: vi.fn(), focus: vi.fn(), disabled: false });
const grupoCon = (boton: ReturnType<typeof elemento> | null) => ({ ...elemento(), querySelector: () => boton });
const comoGrupo = (grupo: object) => grupo as unknown as HTMLElement;

afterEach(() => {
  vi.useRealTimers();
});

describe('ir al botón de cerrar la carga inicial', () => {
  it('trae a la vista el botón y le da el foco', () => {
    const boton = elemento();

    enfocarElCierre(comoGrupo(grupoCon(boton)));

    expect(boton.scrollIntoView).toHaveBeenCalledWith({ block: 'center' });
    expect(boton.focus).toHaveBeenCalled();
  });

  it('con el botón apagado, el foco queda en su grupo', () => {
    const boton = { ...elemento(), disabled: true };
    const grupo = grupoCon(boton);

    enfocarElCierre(comoGrupo(grupo));

    expect(grupo.focus).toHaveBeenCalled();
    expect(boton.focus).not.toHaveBeenCalled();
  });

  it('espera a que la sección esté lista y lo hace una sola vez', async () => {
    vi.useFakeTimers();
    const boton = elemento();
    const listo = ref(false);
    usarIrAlCierre(shallowRef(comoGrupo(grupoCon(boton))), () => listo.value);

    vi.runAllTimers();
    expect(boton.focus).not.toHaveBeenCalled();

    for (const valor of [true, false, true]) {
      listo.value = valor;
      await nextTick();
    }
    vi.runAllTimers();
    expect(boton.focus).toHaveBeenCalledTimes(1);
  });
});
