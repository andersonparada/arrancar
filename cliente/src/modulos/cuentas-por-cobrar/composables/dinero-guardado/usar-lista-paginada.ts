import { onMounted, ref, shallowRef, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { Pagina } from '../../servicios/tipos-de-dinero-guardado';

export const POR_PAGINA = 12;

/** Trae una página; si falla avisa y deja lo que había. */
function usarPagina<Fila>(pedir: (pagina: number) => Promise<Pagina<Fila>>, puedeVer: boolean) {
  const avisos = usarAvisos();
  const filas = shallowRef<Fila[]>([]);
  const total = ref(0);
  const cargando = ref(puedeVer);
  const fallo = ref(false);

  async function traer(pagina: number): Promise<void> {
    if (!puedeVer) return;
    cargando.value = true;
    try {
      ({ filas: filas.value, total: total.value } = await pedir(pagina));
      fallo.value = false;
    } catch (error) {
      fallo.value = true;
      avisos.error(error instanceof Error ? error.message : 'No se pudo traer la lista.');
    } finally {
      cargando.value = false;
    }
  }
  return { filas, total, cargando, fallo, traer };
}

/** Una de las dos listas de «Dinero guardado». Sin permiso de verla no se pide. */
export function usarListaPaginada<Fila>(
  pedir: (pagina: number, limite: number) => Promise<Pagina<Fila>>,
  puedeVer: boolean,
) {
  const pagina = ref(1);
  const { traer, ...lista } = usarPagina((numero) => pedir(numero, POR_PAGINA), puedeVer);
  const cargar = () => traer(pagina.value);
  watch(pagina, cargar);
  onMounted(cargar);
  const irA = (numero: number): void => void (pagina.value = numero);
  return { ...lista, pagina, irA, cargar, limite: POR_PAGINA };
}

export type ListaPaginada<Fila> = ReturnType<typeof usarListaPaginada<Fila>>;
