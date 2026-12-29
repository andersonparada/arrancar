<script setup lang="ts">
import { computed, useId } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearFechaHora } from '@/modulos/core/utilidades/formato';
import {
  esperaParaReenviar,
  TIPOS_DE_CONSTANCIA,
  type EdicionDeResolucion,
} from '../composables/resolucion-de-solicitud';
import type { Solicitud } from '../servicios/solicitudes.api';

const props = defineProps<{ solicitud: Solicitud; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ elegir: [archivo: File | null]; subir: []; reenviar: []; confirmar: [] }>();
const edicion = defineModel<EdicionDeResolucion>({ required: true });

const id = useId();
const anulacion = computed(() => props.solicitud.operacion === 'anular');
const espera = computed(() => esperaParaReenviar(props.solicitud.puede.reenviarDesde, new Date()));
const alElegir = (evento: Event) => emit('elegir', (evento.target as HTMLInputElement).files?.[0] ?? null);
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="text-sm">
      Antes de responder, busque la factura en el portal de su certificador o en la SAT<template v-if="anulacion">
        y vea si aparece anulada</template
      >.
    </p>
    <CampoTexto
      v-model="edicion.motivo"
      etiqueta="Motivo"
      :requerido="solicitud.puede.resolver === 'usted_con_motivo'"
      :error="errores.motivo"
      :longitud-maxima="300"
      ayuda="Queda en el historial."
      multilinea
    />
    <fieldset v-if="solicitud.puede.subirXml" class="rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700">
      <legend class="px-1 text-sm font-semibold">Sí salió</legend>
      <label :for="id" class="text-sm">Traiga el archivo XML que descargó del portal</label>
      <input
        :id="id"
        type="file"
        accept=".xml,text/xml,application/xml"
        class="mt-2 block w-full min-w-0 text-sm"
        :aria-invalid="!!errores.xml"
        :aria-describedby="errores.xml ? `${id}-error` : undefined"
        @change="alElegir"
      />
      <p v-if="errores.xml" :id="`${id}-error`" class="mt-1 text-sm text-red-700 dark:text-red-400">
        {{ errores.xml }}
      </p>
      <BotonBase class="mt-3" :cargando="enviando" @click="emit('subir')">Guardar con este XML</BotonBase>
    </fieldset>
    <fieldset
      v-if="solicitud.puede.confirmarAnulacion"
      class="rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700"
    >
      <legend class="px-1 text-sm font-semibold">Sí se anuló</legend>
      <label :for="id" class="text-sm">Traiga la constancia de la anulación (PDF o foto)</label>
      <input
        :id="id"
        type="file"
        :accept="TIPOS_DE_CONSTANCIA"
        class="mt-2 block w-full min-w-0 text-sm"
        :aria-invalid="!!errores.constancia"
        :aria-describedby="errores.constancia ? `${id}-error` : undefined"
        @change="alElegir"
      />
      <p v-if="errores.constancia" :id="`${id}-error`" class="mt-1 text-sm text-red-700 dark:text-red-400">
        {{ errores.constancia }}
      </p>
      <BotonBase class="mt-3" :cargando="enviando" @click="emit('confirmar')">Confirmar que se anuló</BotonBase>
    </fieldset>
    <fieldset v-if="solicitud.puede.reenviarDesde" class="rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700">
      <legend class="px-1 text-sm font-semibold">{{ anulacion ? 'No se anuló' : 'No salió' }}</legend>
      <p v-if="espera" class="mb-2 text-sm">
        Podrá enviarla de nuevo desde el {{ formatearFechaHora(espera) }}: el certificador puede seguir trabajando.
      </p>
      <BotonBase variante="secundario" :deshabilitado="!!espera" :cargando="enviando" @click="emit('reenviar')">
        {{ anulacion ? 'Pedir la anulación de nuevo' : 'Enviarla de nuevo' }}
      </BotonBase>
    </fieldset>
  </div>
</template>
