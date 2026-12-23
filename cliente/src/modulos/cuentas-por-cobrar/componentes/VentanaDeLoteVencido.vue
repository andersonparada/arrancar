<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { CredencialesDeVencido } from '../composables/autorizacion-de-vencido';
import {
  faltaDelMotivo,
  MOTIVOS_DE_VENCIDO,
  NADIE_MAS_AUTORIZA,
  TEXTO_DE_LOTE_VENCIDO,
  type MotivoDeVencido,
} from '../composables/lotes-vencidos';
import { usarVistaDeVencidos } from '../composables/usar-vista-de-vencidos';
import type { SalidaConVencidos } from '../servicios/lotes-vencidos.api';
import ResumenDeLoVencido from './ResumenDeLoVencido.vue';

/**
 * Otra persona autoriza sacar un lote vencido: primero ve qué lotes, cuánto, por cuánto y para quién; luego elige el
 * motivo y escribe su usuario y contraseña. La contraseña no se guarda.
 */
const props = defineProps<{
  salida: SalidaConVencidos | null;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const emit = defineEmits<{ autorizar: [credenciales: CredencialesDeVencido]; cerrar: [] }>();

const usuario = ref('');
const contrasena = ref('');
const motivo = ref<MotivoDeVencido | null>(null);
const motivoTexto = ref('');
const { vista, fallo } = usarVistaDeVencidos(() => props.salida);
const falta = computed(() => faltaDelMotivo(motivo.value, motivoTexto.value));
const puede = computed(() => !!vista.value?.hayQuienAutorice && !falta.value);

watch(
  () => JSON.stringify(props.salida),
  () => {
    contrasena.value = '';
    motivo.value = null;
    motivoTexto.value = '';
  },
);

function autorizar(): void {
  if (!puede.value) return;
  const credenciales = { usuario: usuario.value, contrasena: contrasena.value };
  emit('autorizar', { ...credenciales, motivo: motivo.value, motivoTexto: motivoTexto.value });
  contrasena.value = '';
}
</script>

<template>
  <VentanaModal :abierta="salida !== null" titulo="Autorizar un lote vencido" encima="maxima" @cerrar="emit('cerrar')">
    <form id="formulario-de-lote-vencido" class="space-y-4" autocomplete="off" @submit.prevent="autorizar">
      <p class="text-sm">{{ TEXTO_DE_LOTE_VENCIDO }}</p>
      <p v-if="fallo" role="alert" class="text-sm text-red-700 dark:text-red-400">{{ fallo }}</p>
      <p v-else-if="!vista" role="status" class="text-sm">Calculando lo que se va a autorizar…</p>
      <p v-else-if="!vista.hayQuienAutorice" role="alert" class="text-sm font-medium">{{ NADIE_MAS_AUTORIZA }}</p>
      <ResumenDeLoVencido v-if="vista" :vista="vista" />
      <template v-if="vista?.hayQuienAutorice">
        <CampoSelector v-model="motivo" etiqueta="Para qué sale" :opciones="MOTIVOS_DE_VENCIDO" requerido />
        <CampoTexto
          v-if="motivo === 'otro'"
          v-model="motivoTexto"
          etiqueta="Explique para qué sale"
          :error="errores.motivoDeLoteVencidoTexto"
          :longitud-maxima="200"
          requerido
        />
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          Debe autorizarlo otra persona con permiso: pídale que escriba aquí su usuario y contraseña.
        </p>
        <CampoTexto
          v-model="usuario"
          etiqueta="Usuario de quien autoriza"
          :error="errores.usuario"
          autocompletar="off"
          sin-correccion
          requerido
        />
        <CampoTexto
          v-model="contrasena"
          etiqueta="Contraseña"
          tipo="password"
          :error="errores.contrasena"
          autocompletar="off"
          requerido
        />
      </template>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="formulario-de-lote-vencido" :cargando="enviando" :deshabilitado="!puede">
        Autorizar
      </BotonBase>
    </template>
  </VentanaModal>
</template>
