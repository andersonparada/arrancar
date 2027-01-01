<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { LARGO_DEL_NUMERO } from '../../composables/ajustes/soporte-posterior';
import { opcionesDeCausaDeFaltante, type EdicionEnEspera } from '../../composables/ajustes/soporte-mientras-espera';
import { ayudaDeCausa } from '../../composables/ajustes/textos-de-ajuste';
import { fechaDeHoy } from '../../composables/compartido/fechas';
import CampoDeArchivo from './CampoDeArchivo.vue';

/** El soporte de un faltante que espera aprobación; en un inventario físico, también su causa y su archivo. */
const props = defineProps<{ errores: Record<string, string>; enviando: boolean; generaDebitoFiscal: boolean }>();
const edicion = defineModel<EdicionEnEspera>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const hoy = fechaDeHoy();
const deConteo = computed(() => edicion.value.modo === 'conteo');
const titulo = computed(() => (deConteo.value ? 'Causa y soporte del faltante' : 'Número del acta o denuncia'));
const ayuda = computed(() =>
  edicion.value.causa ? ayudaDeCausa(edicion.value.causa, props.generaDebitoFiscal) : undefined,
);
</script>

<template>
  <VentanaModal :abierta="edicion.linea !== null" :titulo="titulo" @cerrar="emit('cerrar')">
    <form
      v-if="edicion.linea"
      id="form-de-soporte-en-espera"
      class="space-y-4"
      novalidate
      @submit.prevent="emit('guardar')"
    >
      <p class="text-sm" role="note">«{{ edicion.linea.articuloNombre }}»</p>
      <template v-if="deConteo">
        <CampoSelector
          v-model="edicion.causa"
          etiqueta="Causa"
          :opciones="opcionesDeCausaDeFaltante(edicion.linea)"
          requerido
          :ayuda="ayuda"
          :error="errores.causa"
        />
        <p class="text-sm font-medium">Revise la causa: después de aprobar ya no se puede cambiar.</p>
      </template>
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.numero"
          etiqueta="Número del acta o la denuncia"
          :longitud-maxima="LARGO_DEL_NUMERO"
          :error="errores.soporteNumero"
        />
        <CampoTexto
          v-model="edicion.fecha"
          etiqueta="Fecha del acta (opcional)"
          tipo="date"
          :maximo="hoy"
          :error="errores.soporteFecha"
        />
      </div>
      <CampoDeArchivo
        v-if="deConteo"
        v-model="edicion.archivo"
        etiqueta="Archivo (PDF o foto)"
        :ayuda="
          edicion.linea.tieneArchivo ? 'Ya hay un archivo: elija otro solo si va a reemplazarlo.' : 'Varios, en un PDF.'
        "
        :error="errores.archivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" :disabled="enviando" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-soporte-en-espera" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
