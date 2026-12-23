<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { usarReparto } from '../../composables/jornadas/usar-reparto';
import FilaDePersonaRapida from '../trabajadores/FilaDePersonaRapida.vue';
import ControlesDeLaParte from './ControlesDeLaParte.vue';
import PrimerDiaDeLaPersona from './PrimerDiaDeLaPersona.vue';
import PersonaSugeridaDelReparto from './PersonaSugeridaDelReparto.vue';

/** Las propuestas, las que se agregaron buscando y las que se van a dar de alta. */
const props = defineProps<{ reparto: ReturnType<typeof usarReparto>; unidad: string | null; hayUnidades: boolean }>();
const { partes, sugeridas, personas } = props.reparto;

const parteDe = (trabajadorId: string) => partes.value.find((p) => p.trabajadorId === trabajadorId);
const sugeridasIds = computed(() => new Set(sugeridas.value.map((s) => s.trabajadorId)));
const agregadas = computed(() => partes.value.filter((p) => p.trabajadorId && !sugeridasIds.value.has(p.trabajadorId)));
</script>

<template>
  <ul class="space-y-2">
    <li v-for="(parte, indice) in personas.nuevas.value" :key="parte.clave" class="space-y-2">
      <FilaDePersonaRapida
        v-model="parte.nueva!"
        :numero="indice + 1"
        :posicion="indice"
        :errores="reparto.erroresDeAltas.value"
        :departamentos="personas.geografia.departamentos.value"
        :municipios="personas.geografia.municipiosDe(parte.nueva!.departamentoCodigo)"
        @quitar="personas.quitar(parte.clave)"
      />
      <PrimerDiaDeLaPersona
        :model-value="parte"
        :datos="personas.datosParaAltas.value"
        :errores="reparto.erroresDe(parte.clave)"
      />
      <ControlesDeLaParte
        :model-value="parte"
        :etiqueta="`la persona nueva ${indice + 1}`"
        :unidad="unidad"
        :hay-unidades="hayUnidades"
        :errores="reparto.erroresDe(parte.clave)"
      />
    </li>
    <li
      v-for="parte in agregadas"
      :key="parte.clave"
      class="rounded-2xl bg-white p-3 ring-2 ring-campo-600 dark:bg-tierra-800/60"
    >
      <div class="mb-2 flex items-center justify-between gap-2">
        <p class="min-w-0 truncate font-medium">{{ parte.nombre }}</p>
        <BotonBase
          variante="fantasma"
          pequeno
          :aria-label="`Quitar a ${parte.nombre}`"
          @click="personas.quitar(parte.clave)"
        >
          Quitar
        </BotonBase>
      </div>
      <ControlesDeLaParte
        :model-value="parte"
        :etiqueta="parte.nombre"
        :unidad="unidad"
        :hay-unidades="hayUnidades"
        :errores="reparto.erroresDe(parte.clave)"
      />
    </li>
    <li v-for="persona in sugeridas" :key="persona.trabajadorId">
      <PersonaSugeridaDelReparto
        :persona="persona"
        :parte="parteDe(persona.trabajadorId)"
        :unidad="unidad"
        :hay-unidades="hayUnidades"
        :errores="reparto.erroresDe(persona.trabajadorId)"
        @tocar="reparto.tocar(persona)"
      />
    </li>
  </ul>
</template>
