<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeFiniquitoNuevo } from '../../composables/planillas/edicion-de-finiquito';
import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';

/**
 * Crear una planilla de finiquito: se elige el grupo de pago y el rango de fechas de fin de quienes se liquidan. La
 * planilla liquida a quienes terminaron su relación con fecha de fin dentro del rango; los recibos se arman al calcular.
 */
const props = defineProps<{ grupos: GrupoDePago[]; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeFiniquitoNuevo>({ required: true });

const opcionesDeGrupo = computed(() =>
  props.grupos
    .filter((g) => g.activo)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map((g) => ({ valor: g.id as string | null, texto: g.nombre })),
);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Nueva planilla de finiquito" @cerrar="emit('cerrar')">
    <form id="form-finiquito-nuevo" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-700 dark:text-tierra-200">
        Liquida las prestaciones de quienes terminaron su relación con su último día de trabajo dentro del rango. Antes
        termine las relaciones desde el listado de trabajadores («Terminar temporada» para un grupo).
      </p>
      <CampoSelector
        v-model="edicion.grupoDePagoId"
        etiqueta="Grupo de pago"
        requerido
        :opciones="opcionesDeGrupo"
        :error="errores.grupoDePagoId"
      />
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.desde"
          etiqueta="Último día de trabajo, desde"
          tipo="date"
          requerido
          :error="errores.desde"
        />
        <CampoTexto
          v-model="edicion.hasta"
          etiqueta="Último día de trabajo, hasta"
          tipo="date"
          requerido
          :error="errores.hasta"
        />
      </div>
      <CampoTexto
        v-model="edicion.fechaDePago"
        etiqueta="Fecha de pago"
        tipo="date"
        ayuda="Si la deja vacía, se paga el último día del rango."
        :error="errores.fechaDePago"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-finiquito-nuevo" :cargando="enviando">Crear planilla</BotonBase>
    </template>
  </VentanaModal>
</template>
