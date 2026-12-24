<script setup lang="ts">
import { computed, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import * as edicion from '../../composables/dia/edicion-del-dia';
import { avisoDeCombinacion } from '../../composables/dia/combinacion-del-dia';
import * as reglas from '../../composables/dia/reglas-del-dia';
import { NOMBRES_DE_CAUSA } from '../../composables/dia/textos-del-dia';
import FilaDeAsistencia from './FilaDeAsistencia.vue';
import OpcionesDelDia from './OpcionesDelDia.vue';

/** ¿Quién vino? Todos presentes como se propuso; solo se toca a quien es distinto. */
const props = defineProps<{ formas: reglas.Formas; primerDia?: boolean }>();
const dia = defineModel<edicion.DiaEnEdicion>({ required: true });
const abierta = ref<string | null>(null);
const incompletos = computed(() => reglas.hayIncompletos(dia.value, props.formas));
const sinMarcar = computed(() => dia.value.personas.filter((p) => !p.situacion && p.yaAnotado < 1));
const marcarATodos = () => sinMarcar.value.forEach((p) => edicion.marcar(dia.value, p, 'presente'));
const pendiente = computed(() => reglas.sinCausa(dia.value, props.formas).length > 0);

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
        {{ dia.nadieTrabajo ? 'Nadie' : `${edicion.presentes(dia).length} de ${dia.personas.length}` }}
      </span>
    </h2>
    <p v-if="dia.nadieTrabajo" class="rounded-xl bg-trigo-300/30 p-3 text-sm" role="status">
      Marcó que nadie trabajó ese día.
      <BotonBase variante="secundario" pequeno @click="dia.nadieTrabajo = false">No, sí trabajaron</BotonBase>
    </p>
    <template v-else>
      <p v-if="primerDia && sinMarcar.length" class="rounded-xl bg-trigo-300/30 p-3 text-sm" role="status">
        Primer día de esta cuadrilla. Toque a quienes vinieron.
      </p>
      <div class="flex flex-wrap gap-2">
        <BotonBase v-if="primerDia && sinMarcar.length" variante="secundario" pequeno @click="marcarATodos">
          Marcar a todos
        </BotonBase>
        <BotonBase variante="secundario" pequeno @click="edicion.alternarMedioDiaParaTodos(dia)">
          {{ edicion.todosDeMedioDia(dia) ? 'Todo el día para todos' : 'Medio día para todos' }}
        </BotonBase>
        <BotonBase
          v-if="!dia.personas.some((p) => p.candado)"
          variante="fantasma"
          pequeno
          @click="dia.nadieTrabajo = true"
        >
          Nadie trabajó
        </BotonBase>
      </div>
      <div v-if="incompletos" class="space-y-2 rounded-xl bg-trigo-300/30 p-3" :role="pendiente ? 'alert' : undefined">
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
          :incompleta="reglas.estaIncompleto(dia, persona, formas)"
          :causa="reglas.causaDe(dia, persona)"
          :aviso="avisoDeCombinacion(dia, persona, formas)"
          :por-hora="reglas.vaPorHora(dia, persona.ref, formas)"
          :directo="primerDia"
          @abrir="abierta = abierta === persona.ref ? null : persona.ref"
          @eleccion="elegir(persona, $event)"
          @causa="persona.causa = $event"
          @extra="persona.horasExtra = $event"
          @quitar="edicion.quitarPersona(dia, persona.ref)"
          @sacar="edicion.sacarDelDia(dia, persona)"
        />
      </ul>
    </template>
  </section>
</template>
