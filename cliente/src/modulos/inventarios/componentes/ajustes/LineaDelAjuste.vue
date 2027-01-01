<script setup lang="ts">
import { ref } from 'vue';
import { FileText, Paperclip } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearCantidadDeInventario, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { insigniaDeMerma } from '../../composables/ajustes/merma-del-ajuste';
import { botonesDeSoporte, type AccionDeLinea } from '../../composables/ajustes/soporte-mientras-espera';
import { ETIQUETAS_DE_CAUSA_DE_AJUSTE, TIPOS_DE_SOPORTE } from '../../composables/ajustes/textos-de-ajuste';
import type { Ajuste, LineaDeAjuste } from '../../servicios/ajustes.api';
import FacturaDeLaLinea from './FacturaDeLaLinea.vue';

/**
 * Una línea de la ficha del ajuste: lo que falta o sobra, su causa, su soporte y su factura, con las acciones que su
 * estado admite.
 */
const props = defineProps<{
  ajuste: Ajuste;
  linea: LineaDeAjuste;
  admiteSoporte: boolean;
  /** Lleva IVA y el ajuste sigue vigente: uno anulado ya no pide factura. */
  pideFactura: boolean;
  ocupada: boolean;
}>();
const emit = defineEmits<{ subir: [archivo: File | undefined]; abrir: []; accion: [accion: AccionDeLinea] }>();
const entrada = ref<HTMLInputElement | null>(null);

function alElegirArchivo(evento: Event): void {
  const campo = evento.target as HTMLInputElement;
  emit('subir', campo.files?.[0]);
  campo.value = '';
}
const deMerma = () => insigniaDeMerma(props.linea, props.ajuste.estado);
const esFaltante = () => props.linea.cantidad.startsWith('-');
const costoPorCalcular = () => props.ajuste.estado === 'por_aprobar' && props.linea.causa === 'sobrante';
</script>

<template>
  <div class="py-3">
    <div class="flex flex-wrap items-baseline justify-between gap-x-4">
      <p class="min-w-0 font-medium">
        {{ linea.articuloNombre }}
        <span class="text-sm font-normal text-tierra-500">({{ linea.articuloCodigo }})</span>
      </p>
      <p
        class="font-medium"
        :class="esFaltante() ? 'text-red-700 dark:text-red-300' : 'text-campo-700 dark:text-campo-300'"
      >
        {{ esFaltante() ? 'Falta' : 'Sobra' }}
        {{ formatearCantidadDeInventario(linea.cantidad.replace('-', ''), linea.unidadBaseNombre) }}
      </p>
    </div>
    <p class="text-xs text-tierra-500">
      {{ ETIQUETAS_DE_CAUSA_DE_AJUSTE[linea.causa]
      }}<template v-if="linea.loteCodigo"> · Lote {{ linea.loteCodigo }}</template>
    </p>
    <p v-if="linea.costoTotal !== null" class="mt-0.5 text-sm">{{ formatearMonto(linea.costoTotal) }}</p>
    <p v-else-if="costoPorCalcular()" class="mt-0.5 text-sm text-tierra-600 dark:text-tierra-300">
      El costo se calcula al aprobar.
    </p>
    <p v-if="linea.observacion" class="mt-0.5 text-sm text-tierra-600 dark:text-tierra-300">{{ linea.observacion }}</p>
    <div class="mt-2 flex flex-wrap items-center gap-2">
      <InsigniaBase v-if="pideFactura" tono="trigo">Requiere factura</InsigniaBase>
      <span v-if="linea.soporteNumero" class="text-sm">
        Soporte n.º {{ linea.soporteNumero
        }}<template v-if="linea.soporteFecha"> del {{ formatearFecha(linea.soporteFecha) }}</template>
      </span>
      <InsigniaBase v-if="deMerma()" :tono="deMerma()!.tono">{{ deMerma()!.texto }}</InsigniaBase>
      <InsigniaBase
        v-if="linea.conSoporte !== null && linea.causa !== 'merma_normal'"
        :tono="linea.conSoporte ? 'campo' : 'trigo'"
      >
        {{ linea.conSoporte ? 'Con soporte' : 'Sin soporte' }}
      </InsigniaBase>
      <InsigniaBase v-if="linea.soporteNumero && !linea.tieneArchivo" tono="trigo">Falta el archivo</InsigniaBase>
      <BotonBase v-if="linea.tieneArchivo" variante="secundario" :icono="FileText" @click="emit('abrir')">
        Ver soporte
      </BotonBase>
      <span
        v-for="boton in botonesDeSoporte(ajuste, linea)"
        :key="boton.accion"
        v-permiso="boton.permiso"
        class="contents"
      >
        <BotonBase
          variante="secundario"
          class="print:hidden"
          :aria-label="`${boton.texto}: ${linea.articuloNombre}`"
          @click="emit('accion', boton.accion)"
        >
          {{ boton.texto }}
        </BotonBase>
      </span>
      <template v-if="admiteSoporte">
        <span v-permiso="'inventarios.ajustes.crear'" class="contents">
          <BotonBase
            variante="secundario"
            :icono="Paperclip"
            :cargando="ocupada"
            :aria-label="`${linea.tieneArchivo ? 'Reemplazar' : 'Adjuntar'} el soporte de ${linea.articuloNombre}`"
            @click="entrada?.click()"
          >
            {{
              linea.tieneArchivo
                ? 'Reemplazar archivo'
                : linea.causa === 'merma_normal'
                  ? 'Adjuntar acta'
                  : 'Adjuntar acta o denuncia'
            }}
          </BotonBase>
          <input
            ref="entrada"
            type="file"
            class="hidden"
            :accept="TIPOS_DE_SOPORTE"
            tabindex="-1"
            @change="alElegirArchivo"
          />
        </span>
      </template>
    </div>
    <FacturaDeLaLinea :ajuste="ajuste" :linea="linea" />
  </div>
</template>
