<script setup lang="ts">
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { nombreDeCategoria, NOMBRES_DE_PROPIEDAD } from '../../composables/animales/textos-de-animales';
import { potreroDelCorte } from '../../composables/conteos/alcance-de-conteo';
import { NOMBRES_DE_CLASE, resumenDeDiferencia, textoDeDiferencia } from '../../composables/conteos/textos-de-conteos';
import { NOMBRES_DE_ESPECIE } from '../../composables/especies';
import type { FichaDeConteo, LineaDeConteo } from '../../servicios/conteos.api';

/**
 * Lo contado por corte. Con el conteo cerrado muestra también lo que el sistema tenía y la diferencia: los faltantes y
 * los sobrantes primero, porque son lo que hay que revisar.
 */
const props = defineProps<{ ficha: FichaDeConteo }>();

const tonos = { cuadra: 'campo', faltante: 'rojo', sobrante: 'trigo' } as const;
const rotulo = (linea: LineaDeConteo): string =>
  [
    potreroDelCorte(props.ficha.alcance, linea),
    `${nombreDeCategoria(linea.categoria)} (${NOMBRES_DE_ESPECIE[linea.especie]})`,
    NOMBRES_DE_PROPIEDAD[linea.propiedad],
  ]
    .filter(Boolean)
    .join(' · ');
const prioridad = (linea: LineaDeConteo): number => (linea.clase === 'cuadra' || !linea.clase ? 1 : 0);
const ordenadas = (): LineaDeConteo[] => [...props.ficha.lineas].sort((a, b) => prioridad(a) - prioridad(b));
</script>

<template>
  <TarjetaBase class="space-y-3">
    <h2 class="font-semibold">{{ ficha.estado === 'cerrado' ? 'Contado contra el sistema' : 'Lo contado' }}</h2>
    <p v-if="ficha.totalEnSistema !== null" class="text-sm" role="status">
      {{ resumenDeDiferencia(ficha.totalContadas, ficha.totalEnSistema) }}
    </p>
    <p v-if="!ficha.lineas.length" class="text-sm text-tierra-600 dark:text-tierra-300">
      Este conteo no tiene cabezas contadas.
    </p>
    <ul v-else class="divide-y divide-tierra-200 dark:divide-tierra-700">
      <li
        v-for="(linea, indice) in ordenadas()"
        :key="indice"
        class="flex flex-wrap items-center justify-between gap-2 py-2"
      >
        <div class="min-w-0">
          <p class="font-medium">{{ rotulo(linea) }}</p>
          <p class="text-sm text-tierra-600 dark:text-tierra-300">
            Contadas: {{ linea.cabezasContadas }}
            <template v-if="linea.cabezasEnSistema !== null"> · En el sistema: {{ linea.cabezasEnSistema }}</template>
          </p>
        </div>
        <InsigniaBase v-if="linea.clase && linea.diferencia !== null" :tono="tonos[linea.clase]">
          {{ NOMBRES_DE_CLASE[linea.clase] }} {{ linea.clase === 'cuadra' ? '' : textoDeDiferencia(linea.diferencia) }}
        </InsigniaBase>
      </li>
    </ul>
  </TarjetaBase>
</template>
