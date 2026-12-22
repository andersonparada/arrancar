<script setup lang="ts">
import { ClipboardCheck } from 'lucide-vue-next';
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { potreroDelCorte } from '../../composables/conteos/alcance-de-conteo';
import { potrerosSinVer } from '../../composables/conteos/manga-de-conteo';
import { nombreDeCategoria } from '../../composables/animales/textos-de-animales';
import { NOMBRES_DE_ESPECIE } from '../../composables/especies';
import type { DatosDeLineaDeConteo } from '../../servicios/conteos.api';

/**
 * El paso final de la Manga: las cuentas por categoría que salen de lo visto. Si lo anotado viene de sesiones
 * anteriores no se pueden armar solas y se dice qué hacer.
 */
const props = defineProps<{
  lineas: DatosDeLineaDeConteo[];
  sePuede: boolean;
  anotados: number;
  guardando: boolean;
  potreros: Record<string, string>;
}>();
const emit = defineEmits<{ guardar: []; seguir: [] }>();
const nombre = (parcelaId: string | null): string | null =>
  potreroDelCorte('potrero', { parcelaId, parcelaNombre: parcelaId ? props.potreros[parcelaId] : null });
const sinVer = computed(() => potrerosSinVer(props.lineas).map(nombre));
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
      <p v-if="porPotrero" class="text-sm text-tierra-600 dark:text-tierra-300">
        Se comparan los potreros de esta lista y el ganado «Sin potrero»; los demás potreros quedan fuera.
      </p>
      <p
        v-if="porPotrero && sinVer.length"
        class="rounded-lg bg-trigo-300/30 px-3 py-2 text-sm dark:bg-trigo-500/20"
        role="status"
      >
        El sistema tiene ganado en {{ sinVer.join(', ') }} y no vio ningún animal ahí: quedan en 0 para que el cierre
        los muestre como faltantes. Si ese ganado sí está, siga contando antes de guardar.
      </p>
      <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
        <li v-for="(linea, indice) in lineas" :key="indice" class="flex justify-between gap-2 py-1.5">
          <span>
            <template v-if="porPotrero">{{ nombre(linea.parcelaId) }} · </template>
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
        El conteo tiene {{ anotados }} animales anotados y no se pudieron traer todos con su categoría (por ejemplo,
        alguno no estaba en el hato de la finca ese día), así que no se arman las cuentas solas. En la ficha del conteo
        escriba cuántas cabezas hay por categoría; los animales que anotó por arete quedan guardados y servirán para
        saber cuáles faltaron.
      </p>
      <BotonBase class="min-h-12 w-full sm:w-auto" @click="emit('seguir')">Ir a la ficha del conteo</BotonBase>
    </template>
  </TarjetaBase>
</template>
