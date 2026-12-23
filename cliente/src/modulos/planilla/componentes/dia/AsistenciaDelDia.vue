<script setup lang="ts">
import { computed, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import * as edicion from '../../composables/dia/edicion-del-dia';
import { causaDe, estaIncompleto, sinCausa, vaPorHora, type Formas } from '../../composables/dia/reglas-del-dia';
import { NOMBRES_DE_CAUSA } from '../../composables/dia/textos-del-dia';
import FilaDeAsistencia from './FilaDeAsistencia.vue';
import OpcionesDelDia from './OpcionesDelDia.vue';

/** ¿Quién vino? Todos presentes como se propuso; solo se toca a quien es distinto. */
const props = defineProps<{ formas: Formas }>();
const dia = defineModel<edicion.DiaEnEdicion>({ required: true });
const abierta = ref<string | null>(null);
const preguntar = computed(() => sinCausa(dia.value, props.formas).length > 0);

function elegir(persona: edicion.PersonaDelDiaEnEdicion, valor: 'vino' | 'medio' | 'falto' | 'permiso'): void {
  if (valor === 'vino' || valor === 'medio') edicion.ponerMedioDia(dia.value, persona, valor === 'medio');
  else edicion.marcar(dia.value, persona, valor);
}
</script>

<template>
  <section class="space-y-2" aria-labelledby="titulo-quien-vino">
    <h2 id="titulo-quien-vino" class="text-lg font-semibold">
      ¿Quién vino?
      <span class="font-normal text-tierra-600 dark:text-tierra-300">
        {{ edicion.presentes(dia).length }} de {{ dia.personas.length }}
      </span>
    </h2>
    <p v-if="dia.nadieTrabajo" class="rounded-xl bg-trigo-300/30 p-3 text-sm" role="status">
      Marcó que nadie trabajó ese día.
      <BotonBase variante="secundario" pequeno @click="dia.nadieTrabajo = false">No, sí trabajaron</BotonBase>
    </p>
    <template v-else>
      <div class="flex flex-wrap gap-2">
        <BotonBase variante="secundario" pequeno @click="edicion.alternarMedioDiaParaTodos(dia)">
          {{ edicion.todosDeMedioDia(dia) ? 'Todo el día para todos' : 'Medio día para todos' }}
        </BotonBase>
        <BotonBase variante="fantasma" pequeno @click="dia.nadieTrabajo = true">Nadie trabajó</BotonBase>
      </div>
      <div v-if="preguntar" class="space-y-2 rounded-xl bg-trigo-300/30 p-3" role="alert">
        <p class="font-medium">¿Por qué fue medio día?</p>
        <p class="text-sm">La respuesta vale para todos; si alguno fue distinto, toque su nombre.</p>
        <OpcionesDelDia
          etiqueta="Por qué fue medio día"
          :opciones="NOMBRES_DE_CAUSA"
          :elegida="dia.causaComun"
          @elegir="dia.causaComun = $event"
        />
      </div>
      <ul class="space-y-1.5">
        <FilaDeAsistencia
          v-for="persona in dia.personas"
          :key="persona.ref"
          :persona="persona"
          :abierta="abierta === persona.ref"
          :incompleta="estaIncompleto(dia, persona, formas)"
          :causa="causaDe(dia, persona)"
          :por-hora="vaPorHora(dia, persona.ref, formas)"
          @abrir="abierta = abierta === persona.ref ? null : persona.ref"
          @eleccion="elegir(persona, $event)"
          @causa="persona.causa = $event"
          @extra="persona.horasExtra = $event"
          @quitar="edicion.quitarPersona(dia, persona.ref)"
        />
      </ul>
    </template>
  </section>
</template>
