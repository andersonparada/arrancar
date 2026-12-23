<script setup lang="ts">
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { ayudaDeLaFechaDeAnulacion } from '../../composables/planillas/ayuda-de-anulacion';
import type { EdicionDeAnulacion } from '../../composables/planillas/edicion-de-planilla';

/** Anular una planilla aprobada: pide el motivo y dice qué pasa con los recibos y las novedades. */
defineProps<{ numero: string; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAnulacion>({ required: true });
const conContabilidad = usarSesion().moduloActivo('contabilidad');
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="`Anular la planilla ${numero}`" @cerrar="emit('cerrar')">
    <form id="form-anulacion" class="space-y-4" @submit.prevent="emit('guardar')">
      <ul class="list-disc space-y-1 pl-5 text-sm text-tierra-700 dark:text-tierra-200">
        <li>Los recibos quedan invalidados.</li>
        <li>Las novedades que tomó quedan libres para otra planilla.</li>
        <li>Una planilla con pagos no se puede anular: primero hay que anular sus pagos.</li>
      </ul>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        :longitud-maxima="300"
        :error="errores.motivo"
        ayuda="Por ejemplo: se aprobó con el período equivocado."
      />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha de la anulación"
        tipo="date"
        :error="errores.fecha"
        :ayuda="ayudaDeLaFechaDeAnulacion(conContabilidad)"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No anular</BotonBase>
      <BotonBase variante="peligro" tipo="submit" form="form-anulacion" :cargando="enviando">Anular planilla</BotonBase>
    </template>
  </VentanaModal>
</template>
