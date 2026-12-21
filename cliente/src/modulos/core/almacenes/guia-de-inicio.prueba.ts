import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { almacenEnMemoria, resumenDePrueba } from '../composables/guia-de-inicio.soporte';
import { usarSesion } from './sesion';

const obtenerSesion = vi.hoisted(() => vi.fn());
vi.mock('../servicios/sesion.api', () => ({ apiSesion: { obtener: obtenerSesion } }));

const { usarGuiaDeInicio } = await import('./guia-de-inicio');

describe('almacén guia-de-inicio', () => {
  let almacen: ReturnType<typeof almacenEnMemoria>;

  beforeEach(async () => {
    almacen = almacenEnMemoria();
    vi.stubGlobal('localStorage', almacen);
    setActivePinia(createPinia());
    obtenerSesion.mockResolvedValue(resumenDePrueba());
    await usarSesion().cargar();
  });

  it('guarda al ocultar y al omitir, y «Guía de inicio» (mostrarTodo) vuelve a mostrar los grupos', () => {
    const guia = usarGuiaDeInicio();
    guia.ocultar('configurar-empresa', ['configurar-empresa']);
    guia.omitir('core.roles');
    expect(JSON.parse(almacen.datos.get('arrancar.guia.u1.e1') ?? '{}')).toMatchObject({
      ocultos: ['configurar-empresa'],
      omitidos: ['core.roles'],
    });
    guia.mostrarTodo();
    expect(guia.estado.ocultos).toEqual([]);
    expect(guia.estado.omitidos).toEqual(['core.roles']);
    expect(JSON.parse(almacen.datos.get('arrancar.guia.u1.e1') ?? '{}').ocultos).toEqual([]);
  });

  it('vuelve a leer el estado al cambiar de empresa o de usuario', async () => {
    almacen.datos.set('arrancar.guia.u1.e2', JSON.stringify({ ocultos: ['x'], omitidos: [], conocidos: [] }));
    almacen.datos.set('arrancar.guia.u2.e1', JSON.stringify({ ocultos: [], omitidos: ['y'], conocidos: [] }));
    const guia = usarGuiaDeInicio();
    expect(guia.estado.ocultos).toEqual([]);

    obtenerSesion.mockResolvedValue(
      resumenDePrueba({ empresa: { id: 'e2', nombre: 'B', cuentaId: 'c', cuentaNombre: 'C' } }),
    );
    await usarSesion().cargar();
    await vi.waitFor(() => expect(guia.estado.ocultos).toEqual(['x']));

    obtenerSesion.mockResolvedValue(
      resumenDePrueba({ usuario: { id: 'u2', usuario: 'b', nombre: 'B', esSuperacceso: false } }),
    );
    await usarSesion().cargar();
    await vi.waitFor(() => expect(guia.estado.omitidos).toEqual(['y']));
  });
});
