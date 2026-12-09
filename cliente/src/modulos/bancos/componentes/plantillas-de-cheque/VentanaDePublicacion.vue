<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeVersion } from '../../composables/plantillas-de-cheque/edicion-de-version';
import {
  ADVERTENCIA_DEL_MOTIVO,
  LIMITES,
  textoDeUso,
} from '../../composables/plantillas-de-cheque/historia-de-plantillas';
import CamposDeMedidasDelFormato from '../formatos-de-cheque/CamposDeMedidasDelFormato.vue';

/**
 * Publicar una versión nueva de una base: parte de las medidas de la vigente. Las versiones no se editan: cada cambio
 * es una versión más, y las cuentas la adoptan cuando quieren.
 */
defineProps<{ errores: Record<string, string>; problemas: string[]; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeVersion>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="`Nueva versión de ${edicion.nombre}`"
    ancha
    @cerrar="emit('cerrar')"
  >
    <form id="form-version-de-plantilla" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="rounded-lg bg-trigo-300/30 p-3 text-sm text-tierra-800 dark:bg-trigo-500/10 dark:text-trigo-300">
        Se publicará la versión {{ edicion.basadaEn + 1 }}. Ninguna cuenta cambia sola: cada una la adopta y vuelve a
        probar su alineación.
        <template v-if="edicion.uso">
          La versión {{ edicion.basadaEn }} la usan hoy: {{ textoDeUso(edicion.uso).toLowerCase() }}.
        </template>
      </p>
      <CampoTexto
        v-model="edicion.nombre"
        etiqueta="Nombre"
        requerido
        :longitud-maxima="LIMITES.nombre"
        :error="errores.nombre"
      />
      <CampoTexto
        v-model="edicion.descripcion"
        etiqueta="Descripción"
        multilinea
        requerido
        :longitud-maxima="LIMITES.descripcion"
        :error="errores.descripcion"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo del cambio"
        multilinea
        requerido
        contar
        :longitud-maxima="LIMITES.motivo"
        :ayuda="ADVERTENCIA_DEL_MOTIVO"
        :error="errores.motivo"
      />
      <CamposDeMedidasDelFormato v-if="edicion.formato" v-model="edicion.formato" capa="base" :problemas="problemas" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-version-de-plantilla" :cargando="enviando" :deshabilitado="!edicion.formato">
        Publicar versión {{ edicion.basadaEn + 1 }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
