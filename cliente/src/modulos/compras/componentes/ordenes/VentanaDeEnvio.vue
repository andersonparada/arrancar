<script setup lang="ts">
import { Copy, FileText, MessageCircle, Share2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { enlaceDeWhatsApp } from '../../composables/ordenes/detalles-de-orden';
import { usarEnvioDeOrden } from '../../composables/ordenes/usar-envio-de-orden';
import CorreoDeLaOrden from './CorreoDeLaOrden.vue';

const props = defineProps<{ abierta: boolean; ordenId: string; puedeCorreo: boolean }>();
defineEmits<{ cerrar: [] }>();
const { envio, copiar, trayendoPdf, verPdf, compartirPdf, elegidos, enviandoCorreo, enviarCorreo } = usarEnvioDeOrden(
  props.ordenId,
  () => props.abierta,
);
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Enviar al proveedor" enfocar-titulo @cerrar="$emit('cerrar')">
    <p v-if="!envio" class="text-sm text-tierra-500">Preparando el mensaje…</p>
    <div v-else class="flex flex-col gap-4">
      <p v-if="envio.reemplazaVersion" role="status" class="text-sm font-medium">
        Ya había enviado la versión {{ envio.reemplazaVersion }}. Mande esta para reemplazarla.
      </p>
      <pre
        tabindex="0"
        aria-label="Mensaje para el proveedor"
        class="max-h-48 overflow-y-auto rounded-lg bg-tierra-100 p-3 font-sans text-sm whitespace-pre-wrap dark:bg-tierra-800"
        >{{ envio.texto }}</pre>
      <ul v-if="envio.whatsapp.length" class="flex flex-col gap-2">
        <li v-for="contacto in envio.whatsapp" :key="`${contacto.nombre}-${contacto.numero}`">
          <a
            :href="enlaceDeWhatsApp(contacto.numero, envio.texto)"
            target="_blank"
            rel="noopener noreferrer"
            class="flex items-center justify-center gap-2 rounded-lg bg-campo-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-campo-800 focus-visible:outline-2 focus-visible:outline-campo-500"
          >
            <MessageCircle class="size-4" aria-hidden="true" />
            WhatsApp a {{ contacto.nombre }}
          </a>
        </li>
      </ul>
      <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <BotonBase variante="secundario" :icono="Share2" :cargando="trayendoPdf" @click="compartirPdf">
          Compartir PDF
        </BotonBase>
        <BotonBase variante="secundario" :icono="FileText" :cargando="trayendoPdf" @click="verPdf">Ver PDF</BotonBase>
        <BotonBase variante="secundario" :icono="Copy" @click="copiar">Copiar texto</BotonBase>
      </div>
      <CorreoDeLaOrden
        v-if="puedeCorreo && envio.correoConfigurado"
        v-model="elegidos"
        :destinatarios="envio.destinatarios"
        :enviando="enviandoCorreo"
        @enviar="enviarCorreo"
      />
    </div>
  </VentanaModal>
</template>
