<script setup lang="ts">
import { computed, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import * as edicion from '../../composables/dia/edicion-del-dia';
import { avisoDeCombinacion } from '../../composables/dia/combinacion-del-dia';
import { ordenAlAbrir, otrasLaboresDe } from '../../composables/dia/gente-de-la-labor';
import { partesPosibles } from '../../composables/dia/partes-del-dia';
import type { Formas } from '../../composables/dia/reglas-del-dia';
import RenglonDePersona from './RenglonDePersona.vue';

/** Un toque agrega o quita. Arriba quien no tiene labor; el orden no se mueve mientras se toca. */
const props = defineProps<{ tarjeta: edicion.TarjetaEnEdicion; dia: edicion.DiaEnEdicion; formas: Formas }>();
const orden = ref(ordenAlAbrir(props.dia, props.tarjeta));
const gente = computed(() => {
  const presentes = new Map(edicion.presentes(props.dia).map((p) => [p.ref, p]));
  const conocidas = orden.value.filter((ref) => presentes.has(ref));
  const nuevas = [...presentes.keys()].filter((ref) => !orden.value.includes(ref));
  return [...conocidas, ...nuevas].map((ref) => presentes.get(ref)!);
});
const quedan = computed(() => edicion.porRepartir(props.dia).length);
const forma = computed(() => props.formas.get(props.tarjeta.formaDeLaborId)!);
const lista = ref<HTMLElement | null>(null);
const partesDe = (persona: edicion.PersonaDelDiaEnEdicion) =>
  partesPosibles({ dia: props.dia, persona, tarjeta: props.tarjeta, formas: props.formas });
const renglonDe = (ref: string) => props.tarjeta.renglones.find((r) => r.ref === ref) ?? null;

/** Con «Siguiente» en el teclado del celular se pasa a la casilla de la persona que sigue. */
function siguiente(desde: HTMLElement): void {
  const casillas = [...(lista.value?.querySelectorAll<HTMLInputElement>('input') ?? [])];
  casillas[casillas.indexOf(desde as HTMLInputElement) + 1]?.focus();
}
</script>

<template>
  <div class="space-y-2">
    <BotonBase v-if="quedan" variante="secundario" pequeno @click="edicion.agregarLosQueQuedan(dia, tarjeta)">
      Todos los que quedan ({{ quedan }})
    </BotonBase>
    <ul ref="lista" class="space-y-1">
      <RenglonDePersona
        v-for="persona in gente"
        :key="persona.ref"
        :persona="persona.ref"
        :nombre="edicion.nombreDe(persona)"
        :otras="otrasLaboresDe(dia, { ref: persona.ref, tarjeta, formas })"
        :renglon="renglonDe(persona.ref)"
        :aviso="renglonDe(persona.ref) ? avisoDeCombinacion(dia, persona, formas) : null"
        :forma="forma"
        :modo="tarjeta.modo"
        :candado="persona.candado"
        :partes="renglonDe(persona.ref) && !persona.candado ? partesDe(persona) : []"
        @parte="edicion.elegirParte(renglonDe(persona.ref)!, $event)"
        @tocar="edicion.tocarEnTarjeta(tarjeta, persona.ref, dia)"
        @escribir="(campo, valor) => edicion.escribirEnRenglon(dia, renglonDe(persona.ref)!, { [campo]: valor })"
        @siguiente="siguiente"
      />
    </ul>
    <p v-if="!gente.length" class="text-sm text-tierra-600 dark:text-tierra-300">Primero marque quién vino.</p>
  </div>
</template>
