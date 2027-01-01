<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { ChevronDown, FileText, Pencil, TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { gravedadDeAviso, textoDeAvisoDeRecibo } from '../../composables/planillas/avisos-de-recibo';
import { textoDelReparto } from '../../composables/planillas/reparto-por-fuente';
import { esReciboDeComplemento, fechasDelRecibo } from '../../composables/planillas/vacaciones-en-el-recibo';
import { lineasPorTipo, sePuedeAjustar } from '../../composables/planillas/edicion-de-ajuste';
import { fechaConDias } from '../../composables/faltas/justificacion-de-falta';
import type { Novedad } from '../../servicios/novedades.api';
import BotonDeJustificar from '../faltas/BotonDeJustificar.vue';
import type { LineaDeRecibo, Recibo } from '../../servicios/planillas.api';

/**
 * El recibo de una persona: su nombre y su neto a la vista y, al abrirlo, cada línea por tipo con sus avisos. Con
 * `puedeAjustar` cada línea tiene su botón para cambiar el monto.
 */
const props = defineProps<{
  recibo: Recibo;
  puedeAjustar: boolean;
  /** Solo en un finiquito calculado y con permiso de ver montos: ofrece la constancia de liquidación de la persona. */
  puedeConstancia?: boolean;
  imprimiendo?: boolean;
  /** Qué constancia imprime el botón, de quién y de qué fechas. */
  etiquetaDeConstancia?: string;
  /** En una de Bono 14 no se pagan días. */
  sinDias?: boolean;
  /** La explicación de las líneas que la necesitan, por id de línea. */
  detalles?: Record<string, string>;
  /** Sus faltas sin justificar del período. */
  faltas?: Novedad[];
}>();
const emit = defineEmits<{ ajustar: [linea: LineaDeRecibo]; constancia: []; justificar: [falta: Novedad] }>();

const abierto = ref(false);
const idDelDetalle = useId();
const grupos = computed(() => lineasPorTipo(props.recibo));
const vacaciones = computed(() => fechasDelRecibo(props.recibo));
const diasPagados = computed(() => {
  if (props.sinDias) return '';
  if (esReciboDeComplemento(props.recibo)) return ' · complemento de vacaciones';
  return ` · ${formatearCantidad(props.recibo.diasPagados, 'días', 2)} pagados`;
});
const porRevisar = computed(
  () => props.recibo.avisos.filter((a) => gravedadDeAviso(a.codigo) !== 'informativo').length,
);
</script>

<template>
  <article class="rounded-2xl bg-white ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700">
    <button
      type="button"
      class="flex w-full items-center gap-2 rounded-2xl p-4 text-left sm:gap-3"
      :aria-expanded="abierto"
      :aria-controls="idDelDetalle"
      @click="abierto = !abierto"
    >
      <span class="min-w-0 flex-1">
        <span class="block break-words font-medium">{{ recibo.nombreDelTrabajador }}</span>
        <span class="block text-xs text-tierra-500"> Recibo {{ recibo.numero }}{{ diasPagados }} </span>
        <span v-if="vacaciones" class="block text-xs text-tierra-500">
          Vacaciones del {{ formatearFecha(vacaciones.desde) }} al {{ formatearFecha(vacaciones.hasta) }}
        </span>
        <InsigniaBase v-if="recibo.sinDocumento" tono="trigo">Sin DPI</InsigniaBase>
      </span>
      <TriangleAlert v-if="porRevisar" class="size-5 shrink-0 text-amber-600" aria-label="Tiene avisos por revisar" />
      <span class="shrink-0 text-right">
        <span class="block text-xs text-tierra-500">Neto</span>
        <span class="block font-semibold tabular-nums">{{ formatearMonto(recibo.neto) }}</span>
      </span>
      <ChevronDown class="size-5 shrink-0 transition-transform" :class="{ 'rotate-180': abierto }" aria-hidden="true" />
    </button>

    <div v-show="abierto" :id="idDelDetalle" class="space-y-4 border-t border-tierra-100 p-4 dark:border-tierra-700">
      <ul v-if="recibo.avisos.length" class="space-y-1 text-sm">
        <li v-for="aviso in recibo.avisos" :key="`${aviso.codigo}-${aviso.detalle ?? ''}`" class="flex gap-2">
          <TriangleAlert class="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span>
            {{ textoDeAvisoDeRecibo(aviso.codigo, aviso, recibo.lineas) }}
            <RouterLink
              v-if="aviso.enlace"
              class="font-medium underline"
              :to="`/planilla/trabajadores/${aviso.enlace.trabajadorId}`"
              >Abrir la ficha de la persona</RouterLink
            >
          </span>
        </li>
      </ul>
      <ul v-if="faltas?.length" class="space-y-2 text-sm" aria-label="Faltas sin justificar">
        <li v-for="falta in faltas" :key="falta.id" class="flex flex-wrap items-center justify-between gap-2">
          <span>Falta sin justificar del {{ fechaConDias(falta) }}</span>
          <BotonDeJustificar
            :falta="falta"
            :nombre="recibo.nombreDelTrabajador"
            @justificar="emit('justificar', falta)"
          />
        </li>
      </ul>
      <section v-for="grupo in grupos" :key="grupo.tipo" :aria-label="grupo.titulo">
        <h4 class="text-xs font-semibold uppercase tracking-wide text-tierra-500">{{ grupo.titulo }}</h4>
        <ul class="mt-1 divide-y divide-tierra-100 dark:divide-tierra-700">
          <li v-for="linea in grupo.lineas" :key="linea.id" class="flex items-center gap-2 py-2 text-sm">
            <span class="min-w-0 flex-1">
              <span class="block">{{ linea.nombreDelConcepto }}</span>
              <span v-if="detalles?.[linea.id]" class="block text-xs text-tierra-500 dark:text-tierra-300">
                {{ detalles[linea.id] }}
              </span>
              <span v-if="linea.expedienteDelEmbargo" class="block text-xs text-tierra-500 dark:text-tierra-300">
                Expediente {{ linea.expedienteDelEmbargo }}
              </span>
              <span v-if="linea.periodoDePrestacion" class="block text-xs text-tierra-500 dark:text-tierra-300">
                Período desde el {{ formatearFecha(linea.periodoDePrestacion) }}
              </span>
              <span v-if="linea.fechaDelAsueto" class="block text-xs text-tierra-500 dark:text-tierra-300">
                {{
                  linea.codigo === 'SEPTIMO_COMIS'
                    ? 'Sexta parte de lo pagado por asueto'
                    : `Asueto del ${formatearFecha(linea.fechaDelAsueto)}`
                }}
              </span>
              <span
                v-else-if="linea.fecha && linea.naturaleza !== 'bonificacion_incentivo'"
                class="block text-xs text-tierra-500 dark:text-tierra-300"
              >
                Del día {{ formatearFecha(linea.fecha) }}
              </span>
              <span v-if="linea.motivoDeAjuste" class="block text-xs text-amber-700 dark:text-amber-300">
                Ajustada a mano: {{ linea.motivoDeAjuste }}
              </span>
              <span
                v-if="textoDelReparto(linea, formatearMonto)"
                class="block text-xs text-tierra-500 dark:text-tierra-300"
              >
                {{ textoDelReparto(linea, formatearMonto) }}
              </span>
            </span>
            <span class="tabular-nums">{{ formatearMonto(linea.monto) }}</span>
            <BotonBase
              v-if="puedeAjustar && sePuedeAjustar(linea)"
              variante="fantasma"
              pequeno
              :icono="Pencil"
              :aria-label="`Ajustar ${linea.nombreDelConcepto} de ${recibo.nombreDelTrabajador}`"
              @click="emit('ajustar', linea)"
            />
          </li>
        </ul>
      </section>
      <p v-if="!grupos.length" class="text-sm text-tierra-600">Este recibo no tiene líneas.</p>
      <BotonBase
        v-if="puedeConstancia"
        variante="secundario"
        pequeno
        :icono="FileText"
        :deshabilitado="imprimiendo"
        :aria-label="etiquetaDeConstancia ?? `Constancia de ${recibo.nombreDelTrabajador}`"
        @click="emit('constancia')"
      >
        Constancia
      </BotonBase>
    </div>
  </article>
</template>
