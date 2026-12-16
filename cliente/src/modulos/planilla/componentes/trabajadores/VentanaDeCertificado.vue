<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  MAXIMO_DE_TEXTO_DEL_CERTIFICADO,
  type EdicionDeCertificado,
} from '../../composables/trabajadores/edicion-de-certificado';

/**
 * El certificado de trabajo (CT art. 87) lleva solo lo que manda la ley. La eficiencia, la conducta y la causa van
 * únicamente si el trabajador las pide; no se guardan los textos, solo queda constancia de cada impresión.
 */
defineProps<{ errores: Record<string, string>; enviando: boolean; nombre: string }>();
const emit = defineEmits<{ cerrar: []; imprimir: [] }>();
const edicion = defineModel<EdicionDeCertificado>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Certificado de trabajo" @cerrar="emit('cerrar')">
    <form id="form-certificado" class="space-y-4" @submit.prevent="emit('imprimir')">
      <p class="text-sm text-tierra-700 dark:text-tierra-200">
        Certificado de trabajo de {{ nombre }}: fechas de la relación, clase de trabajo y salario del último período de
        pago. La ley dice «únicamente» eso, así que lo demás solo va si el trabajador lo pide. Cada impresión queda
        registrada con quién la hizo y cuándo.
      </p>
      <CampoTexto
        v-model="edicion.eficiencia"
        etiqueta="Eficiencia (si el trabajador pidió que conste)"
        multilinea
        contar
        :longitud-maxima="MAXIMO_DE_TEXTO_DEL_CERTIFICADO"
        :error="errores.eficiencia"
        ayuda="Déjelo vacío si no lo pidió."
      />
      <CampoTexto
        v-model="edicion.conducta"
        etiqueta="Comportamiento (si el trabajador pidió que conste)"
        multilinea
        contar
        :longitud-maxima="MAXIMO_DE_TEXTO_DEL_CERTIFICADO"
        :error="errores.conducta"
        ayuda="Déjelo vacío si no lo pidió."
      />
      <CampoInterruptor
        v-model="edicion.causa"
        etiqueta="Que conste la causa de la terminación"
        descripcion="Márquelo solo si el trabajador lo pidió."
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-certificado" :cargando="enviando">Imprimir certificado</BotonBase>
    </template>
  </VentanaModal>
</template>
