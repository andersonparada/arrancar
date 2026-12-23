import { computed, ref, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { AvisoDeCostos } from '../../servicios/labores.api';
import { guardarMarcas, marcaDe, marcasOcultas } from './avisos-ocultos';

/** Un aviso de los costos; con `marca`, se puede ocultar. */
export type AvisoVisible = AvisoDeCostos & { marca: string | null };

/** Los avisos que la persona ya revisó quedan ocultos en este dispositivo y se pueden volver a mostrar. */
export function usarAvisosOcultos(cicloId: string, avisos: Ref<AvisoDeCostos[]>) {
  const usuarioId = usarSesion().usuario?.id ?? '';
  const ocultas = ref(marcasOcultas(window.localStorage));
  const todos = computed<AvisoVisible[]>(() =>
    avisos.value.map((aviso) => ({ ...aviso, marca: marcaDe(aviso, usuarioId, cicloId) })),
  );
  const estaOculto = ({ marca }: AvisoVisible) => marca !== null && ocultas.value.includes(marca);
  const fijar = (marcas: string[]) => {
    ocultas.value = marcas;
    guardarMarcas(window.localStorage, marcas);
  };
  return {
    visibles: computed(() => todos.value.filter((aviso) => !estaOculto(aviso))),
    cuantosOcultos: computed(() => todos.value.filter(estaOculto).length),
    ocultar: (marca: string) => fijar([...ocultas.value, marca]),
    mostrarOcultos: () => fijar(ocultas.value.filter((m) => !todos.value.some((aviso) => aviso.marca === m))),
  };
}
