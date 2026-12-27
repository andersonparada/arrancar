import { createPinia } from 'pinia';
import { createRenderer, defineComponent, h } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiSesion, type ResumenSesion } from '@/modulos/core/servicios/sesion.api';
import { apiAplicaciones, type Aplicacion, type AnimalEnRetiro } from '../../servicios/aplicaciones.api';
import type { Lote } from '../../servicios/lotes.api';
import { usarSanidadDelLote } from './usar-sanidad-del-lote';

/** Un renderizador sin DOM: basta para que el composable se monte como en la pantalla. */
const { createApp } = createRenderer<{ id: number }, { id: number }>({
  patchProp: () => undefined,
  insert: () => undefined,
  remove: () => undefined,
  createElement: () => ({ id: 0 }),
  createText: () => ({ id: 0 }),
  createComment: () => ({ id: 0 }),
  setText: () => undefined,
  setElementText: () => undefined,
  parentNode: () => null,
  nextSibling: () => null,
});

const esperar = () => new Promise((resolver) => setTimeout(resolver, 0));
const LOTE = { id: 'l1', localidadId: 'f1' } as Lote;
const APLICACION = { id: 'a1', productoNombre: 'Ivermectina', fecha: '2026-04-01', estado: 'vigente' } as Aplicacion;

async function montar() {
  vi.spyOn(apiSesion, 'obtener').mockResolvedValue({
    permisos: ['ganaderia.sanidad.ver'],
    configuracion: {},
  } as unknown as ResumenSesion);
  const pinia = createPinia();
  await usarSesion(pinia).cargar();
  let usado!: ReturnType<typeof usarSanidadDelLote>;
  const Componente = defineComponent({
    setup() {
      usado = usarSanidadDelLote(() => LOTE);
      return () => h('sanidad');
    },
  });
  createApp(Componente).use(pinia).mount({ id: 1 });
  await esperar();
  return { s: usado, avisos: usarAvisos(pinia) };
}

describe('sanidad de un lote en su ficha', () => {
  it('dice hasta cuándo está en retiro y, al eliminar la aplicación mal anotada, lo vuelve a preguntar', async () => {
    const listar = vi.spyOn(apiAplicaciones, 'listarDelLote').mockResolvedValue([APLICACION]);
    const enRetiro = vi
      .spyOn(apiAplicaciones, 'enRetiro')
      .mockResolvedValue([
        { loteId: 'otro', retiroDeCarneHasta: '2026-09-09' } as AnimalEnRetiro,
        { loteId: 'l1', retiroDeCarneHasta: '2026-05-01', retiroDeLecheHasta: null } as AnimalEnRetiro,
      ]);
    const eliminar = vi.spyOn(apiAplicaciones, 'eliminar').mockResolvedValue(undefined as never);
    const { s, avisos } = await montar();
    vi.spyOn(avisos, 'confirmar').mockResolvedValue(true);

    expect(listar).toHaveBeenCalledWith('l1');
    expect(enRetiro).toHaveBeenCalledWith({ localidadId: 'f1' });
    expect(s.sanidad.value.retiroDeCarneHasta).toBe('2026-05-01');

    listar.mockResolvedValue([]);
    enRetiro.mockResolvedValue([]);
    await s.eliminar(APLICACION);

    expect(eliminar).toHaveBeenCalledWith('a1');
    expect(s.sanidad.value).toEqual({ aplicaciones: [], retiroDeCarneHasta: null, retiroDeLecheHasta: null });
  });

  it('si no se pudo leer, lo dice en vez de parecer sin retiro, y se puede volver a leer', async () => {
    vi.spyOn(apiAplicaciones, 'listarDelLote').mockResolvedValue([]);
    const enRetiro = vi.spyOn(apiAplicaciones, 'enRetiro').mockRejectedValue(new Error('Sin conexión'));
    const { s } = await montar();
    expect(s.fallo.value).toBe(true);

    enRetiro.mockResolvedValue([{ loteId: 'l1', retiroDeCarneHasta: '2026-05-01' } as AnimalEnRetiro]);
    await s.cargar();

    expect(s.fallo.value).toBe(false);
    expect(s.sanidad.value.retiroDeCarneHasta).toBe('2026-05-01');
  });
});
