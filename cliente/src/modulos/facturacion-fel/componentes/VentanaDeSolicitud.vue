<script setup lang="ts">
import { Download } from 'lucide-vue-next';
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFechaHora } from '@/modulos/core/utilidades/formato';
import {
  explicacionDe,
  quienDebeResolver,
  textoDelEstado,
  textoDelIntento,
  tituloDe,
} from '../composables/estado-de-solicitud';
import type { EdicionDeResolucion } from '../composables/resolucion-de-solicitud';
import type { SolicitudConHistorial } from '../servicios/solicitudes.api';
import ResolucionDeSolicitud from './ResolucionDeSolicitud.vue';
import RespuestaSat from './RespuestaDeLaSat.vue';
import type { RespuestaDeLaSat } from '../servicios/solicitudes.api';

const props = defineProps<{
  solicitud: SolicitudConHistorial | null;
  puedeResolver: boolean;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{
  cerrar: [];
  elegir: [archivo: File | null];
  subir: [];
  reenviar: [];
  confirmar: [];
  constancia: [];
  marcar: [respuesta: RespuestaDeLaSat];
}>();
const edicion = defineModel<EdicionDeResolucion>({ required: true });

const aviso = computed(() => (props.solicitud ? quienDebeResolver(props.solicitud, props.puedeResolver) : null));
const resuelve = computed(() => !!props.solicitud?.puede.resolver && !aviso.value);
</script>

<template>
  <VentanaModal
    :abierta="!!solicitud"
    :titulo="solicitud ? tituloDe(solicitud) : 'Factura'"
    enfocar-titulo
    @cerrar="emit('cerrar')"
  >
    <div v-if="solicitud" class="flex flex-col gap-4">
      <div>
        <p class="font-medium">{{ textoDelEstado(solicitud) }}</p>
        <p v-if="explicacionDe(solicitud)" class="text-sm wrap-anywhere">{{ explicacionDe(solicitud) }}</p>
        <p v-if="solicitud.camposConDiferencias?.length" class="text-sm">
          No coincide: {{ solicitud.camposConDiferencias.join(', ') }}.
        </p>
      </div>
      <section aria-label="Qué ha pasado">
        <h3 class="text-sm font-semibold">Qué ha pasado</h3>
        <p v-if="!solicitud.historial.length" class="text-sm text-tierra-500">Todavía no se ha enviado.</p>
        <ol v-else class="mt-1 flex flex-col gap-1.5 text-sm">
          <li v-for="intento in solicitud.historial" :key="intento.numero">
            <span class="text-tierra-500">{{ formatearFechaHora(intento.empezoEn) }}</span>
            · {{ textoDelIntento(intento) }}
            <span v-if="intento.mensaje" class="block wrap-anywhere text-tierra-500">{{ intento.mensaje }}</span>
          </li>
        </ol>
      </section>
      <p v-if="solicitud.puede.verConstancia && puedeResolver">
        <BotonBase variante="secundario" :icono="Download" @click="emit('constancia')">Bajar la constancia</BotonBase>
      </p>
      <p v-if="aviso" class="text-sm font-medium" role="note">{{ aviso }}</p>
      <RespuestaSat
        v-if="solicitud.puede.marcarAceptacion && puedeResolver"
        :key="solicitud.id"
        :enviando="enviando"
        @marcar="emit('marcar', $event)"
      />
      <ResolucionDeSolicitud
        v-if="resuelve"
        v-model="edicion"
        :solicitud="solicitud"
        :errores="errores"
        :enviando="enviando"
        @elegir="emit('elegir', $event)"
        @subir="emit('subir')"
        @reenviar="emit('reenviar')"
        @confirmar="emit('confirmar')"
      />
    </div>
  </VentanaModal>
</template>
