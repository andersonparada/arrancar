import { computed, ref, type Ref } from 'vue';
import { cantidadesRaras, type CantidadRara } from './cantidades-raras';
import type { DiaEnEdicion } from './edicion-del-dia';
import { sinHoras, textoDeLasCantidades } from './lo-que-falta';
import type { Formas } from './reglas-del-dia';

/** A qué labor (y a qué casilla) llevar la pantalla. */
export interface DestinoEnLasLabores {
  clave: number;
  ref?: string;
}

/** Lo que la barra advierte sin impedir: cantidades en blanco o raras, y a dónde ir para completarlas. */
export function usarAvisosDeCaptura(dia: Ref<DiaEnEdicion>, formas: Ref<Formas>) {
  const confirmadas = ref(new Set<string>());
  const rara = computed<CantidadRara | null>(
    () => cantidadesRaras(dia.value, formas.value).find((r) => !confirmadas.value.has(r.llave)) ?? null,
  );
  const faltantes = computed(() => textoDeLasCantidades(dia.value, formas.value));
  const faltanHoras = computed<DestinoEnLasLabores | null>(() => {
    const [primera] = sinHoras(dia.value, formas.value);
    return primera ? { clave: primera.clave } : null;
  });
  const confirmar = (llave: string) => (confirmadas.value = new Set([...confirmadas.value, llave]));
  return { rara, faltantes, faltanHoras, confirmar };
}
