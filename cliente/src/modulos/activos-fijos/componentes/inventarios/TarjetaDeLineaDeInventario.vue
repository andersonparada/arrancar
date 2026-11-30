<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { esGrupo } from '../../composables/inventarios/lineas-de-inventario';
import type { LineaDeInventario, ResultadoDeConteo } from '../../servicios/inventarios.api';

/** Un activo de la lista del inventario: su código, lo hallado y, mientras se cuenta, cómo anotarlo. */
const props = defineProps<{ linea: LineaDeInventario; enCurso: boolean; puedeContar: boolean }>();
const emit = defineEmits<{ contar: [linea: LineaDeInventario] }>();

const INSIGNIAS: Record<ResultadoDeConteo, { texto: string; tono: 'campo' | 'trigo' | 'tierra' | 'rojo' }> = {
  pendiente: { texto: 'Sin contar', tono: 'tierra' },
  encontrado: { texto: 'Encontrado', tono: 'campo' },
  no_encontrado: { texto: 'No encontrado', tono: 'rojo' },
  en_otra_ubicacion: { texto: 'En otra localidad', tono: 'trigo' },
};

function detalle(): string {
  const { resultado, cantidadEncontrada, cantidadEsperada, localidadEncontradaNombre } = props.linea;
  if (resultado === 'en_otra_ubicacion') return `Se encontró en ${localidadEncontradaNombre ?? 'otra localidad'}.`;
  if (resultado === 'encontrado' && cantidadEncontrada !== null)
    return `Se encontraron ${cantidadEncontrada} de ${cantidadEsperada} piezas.`;
  return esGrupo(props.linea) ? `Grupo de ${cantidadEsperada} piezas.` : '';
}
</script>

<template>
  <TarjetaBase class="space-y-2">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <p class="font-semibold break-words">{{ linea.descripcion }}</p>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ linea.codigo }}</p>
      </div>
      <InsigniaBase :tono="INSIGNIAS[linea.resultado].tono">{{ INSIGNIAS[linea.resultado].texto }}</InsigniaBase>
    </div>
    <p v-if="detalle()" class="text-sm">{{ detalle() }}</p>
    <BotonBase
      v-if="enCurso && puedeContar"
      variante="secundario"
      class="w-full print:hidden"
      @click="emit('contar', linea)"
    >
      {{ linea.resultado === 'pendiente' ? 'Contar' : 'Volver a contar' }}
    </BotonBase>
  </TarjetaBase>
</template>
