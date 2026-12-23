<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { EdicionDeDescarte } from '../../composables/recepciones/edicion-de-descarte';
import { AYUDA_PARA_DEVOLVER } from '../../composables/recepciones/textos-de-descarte';
import type { LineaPorRecibir } from '../../servicios/recepciones.api';
import AvisoDeTrabajando from '../compartido/AvisoDeTrabajando.vue';
import AyudaDeCompraEnSaldosIniciales from '../compartido/AyudaDeCompraEnSaldosIniciales.vue';
import CausaDelDescarte from './CausaDelDescarte.vue';

/** Descartar una línea de la bandeja: dice qué va a pasar y pide el motivo y, si toca, la causa. */
defineProps<{
  linea: LineaPorRecibir | null;
  resumen: string;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const edicion = defineModel<EdicionDeDescarte>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Descartar la línea" @cerrar="emit('cerrar')">
    <form v-if="linea" id="form-de-descarte" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm font-medium">
        {{ linea.documento }} · línea {{ linea.numeroDeLinea }} · {{ linea.conceptoNombre }} ({{
          formatearMonto(linea.pendiente)
        }})
      </p>
      <p class="text-sm" role="note">{{ resumen }}</p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        :longitud-maxima="300"
        contar
        ayuda="Por qué se hace; queda registrado en la auditoría."
        :error="errores.motivo"
      />
      <CausaDelDescarte v-model="edicion" :linea="linea" :error="errores.causa" />
      <AyudaDeCompraEnSaldosIniciales v-if="linea.preguntaDeCausa !== 'no_se_ofrece'" />
      <p class="text-xs text-tierra-500">{{ AYUDA_PARA_DEVOLVER }}</p>
      <AvisoDeTrabajando :activo="enviando" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-descarte" variante="peligro" :cargando="enviando">Descartar</BotonBase>
    </template>
  </VentanaModal>
</template>
