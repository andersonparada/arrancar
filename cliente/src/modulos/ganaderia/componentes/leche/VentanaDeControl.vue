<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import { estaForzando, type EdicionDeControl } from '../../composables/leche/edicion-de-control';
import { NOMBRES_DE_DESTINO_DE_CONTROL } from '../../composables/leche/textos-de-leche';
import { usarUnidadDeLeche } from '../../composables/leche/usar-unidad-de-leche';

/**
 * Registrar o corregir el control de la leche de una hembra. Si la hembra está en retiro, lo dice antes de guardar; si
 * el servidor rechaza la venta y la persona puede forzarla, aparece el motivo (queda en la auditoría).
 */
const props = defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  retiroHasta: string | null;
  mensajeDeRetiro: string;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeControl>({ required: true });
const { nombre: unidad } = usarUnidadDeLeche();

const forzando = computed(() => estaForzando(edicion.value));
const avisarRetiro = computed(() => props.retiroHasta !== null && edicion.value.destino === 'venta');
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Corregir el control' : 'Control lechero'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-control-lechero" class="space-y-4" @submit.prevent="emit('guardar')">
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.fecha"
          etiqueta="Fecha"
          tipo="date"
          :maximo="hoyEnIso()"
          requerido
          :error="errores.fecha"
        />
        <CampoTexto
          v-model="edicion.litros"
          :etiqueta="`Leche de la hembra (${unidad})`"
          modo-de-entrada="decimal"
          sin-correccion
          requerido
          :error="errores.litros"
        />
      </div>
      <CampoSelector
        v-model="edicion.destino"
        etiqueta="Destino de su leche"
        :opciones="opcionesDeLista(NOMBRES_DE_DESTINO_DE_CONTROL, false)"
        requerido
        :error="errores.destino"
      />
      <p v-if="avisarRetiro && !forzando" class="text-sm font-medium text-trigo-800 dark:text-trigo-300" role="status">
        Está en retiro de leche hasta el {{ formatearFecha(retiroHasta) }}: su leche va a descarte, no a venta.
      </p>
      <div
        v-if="forzando"
        class="space-y-3 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
        role="alert"
      >
        <p>{{ mensajeDeRetiro }}</p>
        <p>
          Si aun así la leche se vende, escriba por qué. Queda anotado con su nombre en la auditoría; lo mejor es elegir
          «Descarte».
        </p>
        <CampoTexto
          v-model="edicion.motivoDeForzado"
          etiqueta="Motivo para vender leche en retiro"
          multilinea
          requerido
          :longitud-maxima="300"
          ayuda="De 10 a 300 letras."
          :error="errores.motivo"
        />
      </div>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="form-control-lechero"
        :variante="forzando ? 'peligro' : 'primario'"
        :cargando="enviando"
      >
        {{ forzando ? 'Vender de todos modos' : 'Guardar el control' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
