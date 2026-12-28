<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import {
  ayudaDeObservaciones,
  OPCIONES_DE_PAGO,
  ofreceSabadoLibre,
  type EdicionDeGoce,
} from '../../composables/vacaciones/edicion-de-goce';
import type { GoceCalculado } from '../../servicios/vacaciones.api';

/** Los campos del goce. Sin `personas`, la persona ya está elegida (se abrió desde su ficha). */
const props = defineProps<{
  personas?: OpcionDeRegistro[];
  goce: GoceCalculado | null;
  errores: Record<string, string>;
  /** No se sabe (o no hay) pendientes: los días se escriben a mano. */
  sinPropuesta?: boolean;
}>();
const edicion = defineModel<EdicionDeGoce>({ required: true });

const escribirDias = (diasHabiles: string | null | undefined): void =>
  void (edicion.value = { ...edicion.value, diasHabiles: diasHabiles ?? '', diasEscritos: Boolean(diasHabiles) });

const sabado = computed(() => ofreceSabadoLibre(edicion.value, props.goce));
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      v-if="personas"
      v-model="edicion.trabajadorId"
      etiqueta="Persona"
      requerido
      :opciones="personas"
      texto-vacio="Elija a la persona"
      :error="errores.trabajadorId"
    />
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.primerDia"
        etiqueta="Primer día de vacaciones"
        tipo="date"
        requerido
        :error="errores.primerDia"
      />
      <CampoTexto
        :model-value="edicion.diasHabiles"
        etiqueta="Días de trabajo que toma"
        tipo="number"
        requerido
        :ayuda="
          sinPropuesta && !edicion.diasHabiles
            ? 'No se le conocen días pendientes: escriba cuántos toma.'
            : 'Sin contar descansos ni asuetos; admite medios.'
        "
        :error="errores.diasHabiles"
        @update:model-value="escribirDias"
      />
    </div>
    <CampoSelector
      v-model="edicion.pago"
      etiqueta="¿Cómo se le pagan?"
      :opciones="OPCIONES_DE_PAGO"
      :error="errores.pago"
    />
    <CampoInterruptor
      v-if="sabado"
      v-model="edicion.sabadoNoSeTrabaja"
      etiqueta="El sábado no lo trabaja"
      descripcion="Con esto los sábados no le gastan días."
    />
    <CampoTexto
      v-model="edicion.observaciones"
      etiqueta="Observaciones"
      :ayuda="ayudaDeObservaciones(edicion, goce)"
      :error="errores.observaciones"
    />
  </div>
</template>
