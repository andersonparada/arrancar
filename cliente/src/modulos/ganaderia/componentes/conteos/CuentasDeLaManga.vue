<script setup lang="ts">
import { ClipboardCheck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { nombreDeCategoria } from '../../composables/animales/textos-de-animales';
import { NOMBRES_DE_ESPECIE } from '../../composables/especies';
import type { DatosDeLineaDeConteo } from '../../servicios/conteos.api';

/**
 * El paso final de la Manga: las cuentas por categoría que salen de lo visto. Si lo anotado viene de sesiones
 * anteriores no se pueden armar solas y se dice qué hacer.
 */
defineProps<{
  lineas: DatosDeLineaDeConteo[];
  sePuede: boolean;
  anotados: number;
  guardando: boolean;
  potreros: Record<string, string>;
}>();
const emit = defineEmits<{ guardar: []; seguir: [] }>();
const porPotrero = defineModel<boolean>('porPotrero', { required: true });
</script>

<template>
  <TarjetaBase class="space-y-3">
    <h2 class="font-semibold">Terminar la manga</h2>
    <template v-if="sePuede">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Estas son las cuentas que salen de los {{ anotados }} animales que vio. Al guardarlas reemplazan lo contado
        antes en este conteo.
      </p>
      <CampoInterruptor v-model="porPotrero" etiqueta="Separar por potrero" />
      <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
        <li v-for="(linea, indice) in lineas" :key="indice" class="flex justify-between gap-2 py-1.5">
          <span>
            <template v-if="linea.parcelaId">{{ potreros[linea.parcelaId] ?? 'Potrero' }} · </template>
            {{ nombreDeCategoria(linea.categoria) }} ({{ NOMBRES_DE_ESPECIE[linea.especie] }})
          </span>
          <strong>{{ linea.cabezasContadas }}</strong>
        </li>
      </ul>
      <BotonBase
        :icono="ClipboardCheck"
        :cargando="guardando"
        class="min-h-12 w-full sm:w-auto"
        @click="emit('guardar')"
      >
        Guardar las cuentas y ver el conteo
      </BotonBase>
    </template>
    <template v-else>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        El conteo ya tenía {{ anotados }} animales anotados y esta sesión no los conoce todos, así que no puedo armar
        las cuentas por categoría solo con lo visto aquí. En la ficha del conteo escriba cuántas cabezas hay por
        categoría; los animales que anotó por arete quedan guardados y servirán para saber cuáles faltaron.
      </p>
      <BotonBase class="min-h-12 w-full sm:w-auto" @click="emit('seguir')">Ir a la ficha del conteo</BotonBase>
    </template>
  </TarjetaBase>
</template>
