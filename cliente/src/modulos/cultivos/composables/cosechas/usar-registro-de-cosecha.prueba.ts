import { createPinia } from 'pinia';
import { createRenderer, defineComponent, h, nextTick } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it, vi } from 'vitest';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiSesion, type ResumenSesion } from '@/modulos/core/servicios/sesion.api';
import { apiCatalogosDeCultivos, type CatalogosDeCultivos } from '../../servicios/catalogos-de-cultivos.api';
import { apiCosechas, type Cosecha } from '../../servicios/cosechas.api';
import { usarRegistroDeCosecha } from './usar-registro-de-cosecha';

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

const CATALOGOS = {
  ciclosParaLabor: [],
  ciclosCerradosParaSubproductos: [],
  productosDeCiclosCerrados: [],
  productosDeCiclos: [
    {
      cicloId: 'c1',
      productos: [{ articuloId: 'maiz', articuloNombre: 'Maíz', papel: 'principal', mermaNormalPct: '20.00' }],
    },
  ],
  bodegasParaCosechar: [{ id: 'b1', nombre: 'Galera' }],
  ultimasBodegasDeCosecha: [],
} as unknown as CatalogosDeCultivos;

async function montar() {
  vi.spyOn(apiSesion, 'obtener').mockResolvedValue({ permisos: [], configuracion: {} } as unknown as ResumenSesion);
  vi.spyOn(apiCatalogosDeCultivos, 'obtener').mockResolvedValue(CATALOGOS);
  const pinia = createPinia();
  await usarSesion(pinia).cargar();
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: {} }] });
  await router.push('/?cicloId=c1');
  let usado!: ReturnType<typeof usarRegistroDeCosecha>;
  const Componente = defineComponent({
    setup() {
      usado = usarRegistroDeCosecha();
      return () => h('registro');
    },
  });
  createApp(Componente).use(pinia).use(router).mount({ id: 1 });
  await esperar();
  return usado;
}

describe('registrar una cosecha', () => {
  it('con «Otra igual» el segundo viaje vuelve a proponer el principal y su merma normal', async () => {
    const registrar = vi.spyOn(apiCosechas, 'registrar').mockResolvedValue({} as Cosecha);
    const registro = await montar();
    const viaje = async () => {
      registro.edicion.value.renglones[0]!.cantidad = '25';
      await registro.guardar();
    };
    await viaje();

    registro.otraIgual();
    await nextTick();

    expect(registro.edicion.value.renglones[0]).toMatchObject({ articuloId: 'maiz', mermaNormalPct: '20.00' });
    await viaje();
    expect(registrar).toHaveBeenCalledTimes(2);
    expect(registrar.mock.calls[1]![0].renglones[0]).toMatchObject({ articuloId: 'maiz', mermaNormalPct: '20.00' });
  });
});
