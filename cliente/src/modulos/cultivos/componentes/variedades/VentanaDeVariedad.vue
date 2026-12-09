<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeVariedad } from '../../composables/variedades/edicion-de-variedad';

defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeVariedad>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar variedad' : 'Nueva variedad'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-variedad" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoTexto
        v-model="edicion.nombre"
        etiqueta="Nombre"
        requerido
        ayuda="Por ejemplo: Burley, Criollo, Maradol."
        :error="errores.nombre"
      />
      <CampoInterruptor
        v-model="edicion.activo"
        etiqueta="Activa"
        descripcion="Una variedad inactiva ya no se ofrece al sembrar, pero se conserva en lo ya registrado."
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-variedad" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
