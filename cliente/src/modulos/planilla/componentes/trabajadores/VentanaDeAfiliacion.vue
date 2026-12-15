<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeAfiliacion } from '../../composables/trabajadores/edicion-de-cambios-de-ficha';

/** Cambiar la afiliación al IGSS: exige un motivo del cambio, que queda en la auditoría. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAfiliacion>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Afiliación al IGSS" @cerrar="emit('cerrar')">
    <form id="form-afiliacion" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoInterruptor v-model="edicion.afiliadoIgss" etiqueta="Afiliado al IGSS" />
      <CampoTexto
        v-if="edicion.afiliadoIgss"
        v-model="edicion.numeroDeAfiliacion"
        etiqueta="Número de afiliación"
        sin-correccion
        ayuda="Si todavía no lo tiene, déjelo vacío: queda en trámite."
        :error="errores.numeroDeAfiliacion"
      />
      <template v-else>
        <p class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="note">
          Trabajar sin afiliación es un incumplimiento, no un régimen: queda registrado en la ficha y en cada recibo.
        </p>
        <CampoTexto
          v-model="edicion.motivoSinIgss"
          etiqueta="Por qué no está afiliado"
          requerido
          multilinea
          contar
          :longitud-maxima="300"
          :error="errores.motivoSinIgss"
        />
      </template>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo del cambio"
        requerido
        ayuda="Por qué se cambia ahora (por ejemplo, «el IGSS entregó el número»). Queda en la auditoría."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-afiliacion" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
