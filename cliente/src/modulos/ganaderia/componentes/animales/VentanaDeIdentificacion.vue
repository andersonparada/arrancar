<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import { nombreDelCampo, type EdicionDeIdentificacion } from '../../composables/animales/edicion-de-cambios';
import { MOTIVOS_DE_IDENTIFICACION } from '../../composables/animales/textos-de-animales';

/** Cambiar el arete o el DIIO del animal: el número viejo queda en su historia, junto con el motivo. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeIdentificacion>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="`Cambiar el ${nombreDelCampo(edicion.campo)}`"
    @cerrar="emit('cerrar')"
  >
    <form id="form-identificacion" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoTexto
        v-model="edicion.nuevo"
        :etiqueta="`${edicion.campo === 'arete' ? 'Arete' : 'DIIO'} nuevo`"
        :ayuda="`Déjelo vacío si el animal se queda sin ${nombreDelCampo(edicion.campo)}.`"
        :modo-de-entrada="edicion.campo === 'diio' ? 'numeric' : 'text'"
        :longitud-maxima="edicion.campo === 'diio' ? 15 : 20"
        sin-correccion
        :error="errores.nuevo"
      />
      <CampoSelector
        v-model="edicion.motivo"
        etiqueta="Motivo"
        :opciones="opcionesDeLista(MOTIVOS_DE_IDENTIFICACION, false)"
        :error="errores.motivo"
      />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha del cambio"
        tipo="date"
        :maximo="hoyEnIso()"
        requerido
        :error="errores.fecha"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-identificacion" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
