import { createRenderer, defineComponent, h } from 'vue';
import { createPinia } from 'pinia';
import { describe, expect, it, vi } from 'vitest';
import { usarSesion } from '@/modulos/core/almacenes/sesion';

const apis = vi.hoisted(() => ({ catalogos: vi.fn(), sesion: vi.fn() }));
vi.mock('../../servicios/catalogos.api', () => ({ apiCatalogosDeGanaderia: { obtener: apis.catalogos } }));
vi.mock('@/modulos/core/servicios/sesion.api', () => ({ apiSesion: { obtener: apis.sesion } }));

import { definicionDeReporte } from './definiciones-de-reportes';
import { usarReferenciasDeReportes } from './usar-referencias-de-reportes';
import { computed } from 'vue';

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

async function montarConPermisos(permisos: string[]) {
  apis.sesion.mockResolvedValue({ permisos, modulosActivos: ['ganaderia'], configuracion: {}, usuario: {} });
  const pinia = createPinia();
  await usarSesion(pinia).cargar();
  let usado!: ReturnType<typeof usarReferenciasDeReportes>;
  const definicion = computed(() => definicionDeReporte('compras-y-ventas'));
  const Componente = defineComponent({
    setup() {
      usado = usarReferenciasDeReportes(definicion);
      return () => h('referencias');
    },
  });
  createApp(Componente).use(pinia).mount({ id: 1 });
  await esperar();
  return usado;
}

describe('referencias de los reportes', () => {
  it('con solo ganaderia.reportes.ver pide las fincas y los terceros y ofrece sus filtros', async () => {
    apis.catalogos.mockResolvedValue({
      fincas: [{ id: 'f1', nombre: 'La Esperanza' }],
      terceros: [{ id: 't1', nombre: 'Ganadera del Sur' }],
      articulos: [],
      parcelas: [],
      razas: [],
      fierros: [],
      productosSanitarios: [],
      instalaciones: [],
    });
    const referencias = await montarConPermisos(['ganaderia.reportes.ver']);
    expect(apis.catalogos).toHaveBeenCalled();
    expect(referencias.visible('localidadId')).toBe(true);
    expect(referencias.visible('terceroId')).toBe(true);
    expect(referencias.visible('compradorId')).toBe(true);
  });

  it('sin ningún permiso de los que dan las listas no las pide y no ofrece esos filtros', async () => {
    apis.catalogos.mockClear();
    const referencias = await montarConPermisos(['ganaderia.lotes.ver']);
    expect(apis.catalogos).not.toHaveBeenCalled();
    expect(referencias.visible('localidadId')).toBe(false);
  });
});
