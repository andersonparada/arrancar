<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { quitaTiempo, type EdicionDeInicio } from '../../composables/trabajadores/edicion-de-inicio';

/** Corregir una fecha de ingreso mal escrita: dice qué pasa con la antigüedad y pide el motivo. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: []; antiguedad: [] }>();
const edicion = defineModel<EdicionDeInicio>({ required: true });
const atrasa = computed(() => quitaTiempo(edicion.value));
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Corregir fecha de ingreso" @cerrar="emit('cerrar')">
    <form id="form-inicio" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-700 dark:text-tierra-200">
        Hoy dice {{ edicion.actual ? formatearFecha(edicion.actual) : '' }}. Se mueve también la primera condición de
        pago. La antigüedad sigue a la fecha nueva si era la misma; habrá que rehacer los papeles del contrato.
      </p>
      <CampoTexto
        v-model="edicion.fechaDeInicio"
        etiqueta="Fecha de ingreso correcta"
        tipo="date"
        requerido
        :error="errores.fechaDeInicio"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        :longitud-maxima="300"
        :error="errores.motivo"
        ayuda="Quedará en la bitácora. Por ejemplo: se escribió mal en el alta."
      />
      <div v-if="atrasa" class="space-y-1 text-sm">
        <label class="flex items-start gap-2">
          <input v-model="edicion.confirmaQueQuitaTiempo" type="checkbox" class="mt-1" />
          <span>
            Esto le quita tiempo de servicio a la persona. Hágalo solo si la fecha estaba mal escrita y guarde un papel
            firmado por ella.
          </span>
        </label>
        <p v-if="errores.confirmaQueQuitaTiempo" class="text-red-700 dark:text-red-400" role="alert">
          {{ errores.confirmaQueQuitaTiempo }}
        </p>
      </div>
      <p class="text-sm text-tierra-700 dark:text-tierra-200">
        Si la persona ya tiene pagos, no cambie esta fecha:
        <button type="button" class="font-semibold underline" @click="emit('antiguedad')">corrija la antigüedad</button
        >.
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-inicio" :cargando="enviando">Corregir</BotonBase>
    </template>
  </VentanaModal>
</template>
