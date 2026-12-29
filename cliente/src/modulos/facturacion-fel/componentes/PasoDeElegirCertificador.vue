<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { TEXTOS_DE_USO, type EdicionDeConexion } from '../composables/edicion-de-conexion';
import type { Certificador, UsoDeConexion } from '../servicios/conexiones.api';

const props = defineProps<{ certificadores: Certificador[]; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeConexion>({ required: true });

const opciones = computed(() => props.certificadores.map(({ clave, nombre }) => ({ valor: clave, texto: nombre })));
const usos = Object.entries(TEXTOS_DE_USO).map(([valor, texto]) => ({ valor: valor as UsoDeConexion, texto }));
</script>

<template>
  <p v-if="!certificadores.length" class="text-sm">
    Todavía no hay ningún certificador disponible para su empresa en este sistema. Pídalo a soporte.
  </p>
  <div v-else class="flex flex-col gap-4">
    <CampoSelector
      v-model="edicion.certificador"
      etiqueta="Certificador"
      :opciones="opciones"
      :error="errores.certificador"
      requerido
    />
    <CampoTexto v-model="edicion.nombre" etiqueta="Nombre para reconocerla" :error="errores.nombre" requerido />
    <CampoSelector v-model="edicion.uso" etiqueta="¿Para qué es?" :opciones="usos" :error="errores.uso" />
  </div>
</template>
