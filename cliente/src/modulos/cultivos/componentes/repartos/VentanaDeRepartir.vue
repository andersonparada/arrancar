<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { noAbsorbidoCon, type EdicionDeReparto } from '../../composables/repartos/edicion-de-reparto';
import type { PropuestaDeReparto } from '../../servicios/repartos.api';
import LineasDeLaPropuesta from './LineasDeLaPropuesta.vue';

/** Repartir la bolsa común de una localidad en un mes, con la propuesta del servidor y el resumen de lo que va a pasar. */
const props = defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  calculando: boolean;
  falta: string | null;
  resumen: string;
  propuesta: PropuestaDeReparto | null;
  localidades: OpcionDeRegistro[];
  rubros: OpcionDeRegistro[];
}>();
const emit = defineEmits<{ cerrar: []; repartir: [] }>();
const edicion = defineModel<EdicionDeReparto>({ required: true });
const noAbsorbido = computed(() => noAbsorbidoCon(props.propuesta, edicion.value.montos));
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Repartir la bolsa común" @cerrar="emit('cerrar')">
    <form id="form-reparto" class="space-y-4" @submit.prevent="emit('repartir')">
      <CampoSelector
        v-model="edicion.localidadId"
        etiqueta="Localidad"
        :opciones="localidades"
        requerido
        :error="errores.localidadId"
      />
      <CampoTexto v-model="edicion.mes" etiqueta="Mes" tipo="month" requerido :error="errores.mes" />
      <CampoSelector
        v-model="edicion.rubroId"
        etiqueta="Rubro en los ciclos"
        :opciones="rubros"
        requerido
        :error="errores.rubroId"
      />
      <CampoInterruptor
        v-model="edicion.deCierre"
        etiqueta="Reparto de cierre del año"
        descripcion="Lleva todo el saldo a gasto del período. Hay uno por localidad y año, en diciembre."
      />
      <p v-if="calculando" class="text-sm text-tierra-500" role="status">Calculando la propuesta…</p>
      <LineasDeLaPropuesta
        v-else-if="propuesta && Number(propuesta.monto) > 0"
        v-model="edicion.montos"
        :propuesta="propuesta"
        :no-absorbido="noAbsorbido"
      />
      <p v-if="resumen" class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">{{ resumen }}</p>
      <p v-else-if="falta" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">{{ falta }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-reparto" :cargando="enviando" :deshabilitado="!!falta">Repartir</BotonBase>
    </template>
  </VentanaModal>
</template>
