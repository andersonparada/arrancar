<script setup lang="ts">
import { computed, ref } from 'vue';
import { ExternalLink, FileUp, Info } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  ayudaDeAnulacionDeConstancia,
  resumenDeAnulacionDeConstancia,
  textoDeSubir,
  textoDelArchivo,
  tituloDeConstancia,
} from '../../composables/retenciones/datos-de-constancias';
import { periodoEnLetras } from '../../composables/retenciones/datos-de-retenciones';
import { MAXIMO_DEL_MOTIVO_DE_RETENCION } from '../../composables/retenciones/acciones-de-retencion';
import type { ConstanciaConRetenciones } from '../../servicios/constancias.api';
import {
  ESTADOS_DE_RETENCION,
  VENTANA_DE_ANULACION_DE_CONSTANCIA as anulacion,
  VENTANA_DE_CONSTANCIAS as textos,
} from '../../textos-de-retenciones';

/** Una constancia: sus datos, las retenciones que ampara, su archivo y la forma de anularla. */
const props = defineProps<{
  constancia: ConstanciaConRetenciones | null;
  cliente: string | null;
  direccionDelArchivo: string;
  subiendo: boolean;
  errorDelArchivo: string;
  anulando: boolean;
  enviandoAnulacion: boolean;
  erroresDeAnulacion: Record<string, string>;
}>();
const emit = defineEmits<{
  cerrar: [];
  subir: [archivo: File];
  pedirAnulacion: [];
  cancelarAnulacion: [];
  anular: [];
}>();
const motivo = defineModel<string>('motivo', { required: true });

const selector = ref<HTMLInputElement | null>(null);
const vigente = computed(() => props.constancia?.estado === 'vigente');
const sePuedeTocar = computed(() => vigente.value && !props.constancia?.esElDocumento);

function alElegirArchivo(): void {
  const elegido = selector.value?.files?.[0];
  if (elegido) emit('subir', elegido);
  if (selector.value) selector.value.value = '';
}
</script>

<template>
  <VentanaModal
    :abierta="constancia !== null"
    :titulo="constancia ? tituloDeConstancia(constancia) : textos.detalle"
    ancha
    @cerrar="emit('cerrar')"
  >
    <div v-if="constancia" class="space-y-5">
      <form v-if="anulando" id="form-anular-constancia" class="space-y-4" novalidate @submit.prevent="emit('anular')">
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          {{ ayudaDeAnulacionDeConstancia(constancia.impuesto) }}
        </p>
        <p class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">
          {{ resumenDeAnulacionDeConstancia(constancia.retenciones.length, constancia.total, constancia.impuesto) }}
        </p>
        <CampoTexto
          v-model="motivo"
          etiqueta="Motivo"
          requerido
          multilinea
          contar
          :longitud-maxima="MAXIMO_DEL_MOTIVO_DE_RETENCION"
          :error="erroresDeAnulacion.motivo"
        />
      </form>

      <template v-else>
        <dl class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
          <div class="min-w-0">
            <dt class="text-xs text-tierra-500">Cliente</dt>
            <dd class="truncate">{{ cliente ?? '—' }}</dd>
          </div>
          <div>
            <dt class="text-xs text-tierra-500">Fecha</dt>
            <dd>{{ formatearFecha(constancia.fecha) }}</dd>
          </div>
          <div>
            <dt class="text-xs text-tierra-500">Total</dt>
            <dd>{{ formatearMonto(constancia.total) }}</dd>
          </div>
          <div>
            <dt class="text-xs text-tierra-500">Estado</dt>
            <dd>
              <InsigniaBase :tono="vigente ? 'campo' : 'rojo'">{{ vigente ? 'Vigente' : 'Anulada' }}</InsigniaBase>
            </dd>
          </div>
        </dl>

        <section aria-labelledby="archivo-de-constancia" class="space-y-2">
          <h3 id="archivo-de-constancia" class="text-sm font-semibold">Archivo</h3>
          <p v-if="constancia.esElDocumento" class="flex gap-2 text-sm text-tierra-600 dark:text-tierra-300">
            <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {{ textos.esElDocumento }}
          </p>
          <template v-else>
            <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ textoDelArchivo(constancia) }}</p>
            <div class="flex flex-wrap gap-2">
              <a
                v-if="constancia.tieneArchivo"
                :href="direccionDelArchivo"
                target="_blank"
                rel="noopener"
                class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-campo-700 ring-1 ring-tierra-200 hover:bg-tierra-50 dark:text-campo-400 dark:ring-tierra-700 dark:hover:bg-tierra-800"
              >
                <ExternalLink class="size-4" aria-hidden="true" />
                {{ textos.verArchivo }}
              </a>
              <span v-if="sePuedeTocar" v-permiso="'libro-de-ventas.retenciones.constancias'" class="contents">
                <BotonBase
                  variante="secundario"
                  pequeno
                  :icono="FileUp"
                  :cargando="subiendo"
                  @click="selector?.click()"
                >
                  {{ textoDeSubir(constancia) }}
                </BotonBase>
                <input
                  ref="selector"
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  class="hidden"
                  :aria-label="textoDeSubir(constancia)"
                  @change="alElegirArchivo"
                />
              </span>
            </div>
            <p v-if="sePuedeTocar" class="text-xs text-tierra-500">{{ textos.archivoAyuda }}</p>
            <p v-if="errorDelArchivo" role="alert" class="text-sm font-medium text-red-700 dark:text-red-400">
              {{ errorDelArchivo }}
            </p>
          </template>
        </section>

        <section aria-labelledby="retenciones-de-constancia" class="space-y-2">
          <h3 id="retenciones-de-constancia" class="text-sm font-semibold">{{ textos.retenciones }}</h3>
          <ul class="divide-y divide-tierra-100 text-sm dark:divide-tierra-800">
            <li
              v-for="retencion in constancia.retenciones"
              :key="retencion.id"
              class="flex flex-wrap justify-between gap-x-4 py-2"
            >
              <span class="min-w-0">
                {{ retencion.nombreDeLaRegla }}
                <span class="block text-xs text-tierra-500">
                  Cuenta en {{ periodoEnLetras(retencion.periodoDeAplicacion) }} ·
                  {{ ESTADOS_DE_RETENCION[retencion.estadoVisible].texto }}
                </span>
              </span>
              <strong class="tabular-nums">{{ formatearMonto(retencion.monto) }}</strong>
            </li>
          </ul>
        </section>
      </template>
    </div>
    <template #pie>
      <template v-if="anulando">
        <BotonBase variante="secundario" @click="emit('cancelarAnulacion')">Volver</BotonBase>
        <BotonBase tipo="submit" form="form-anular-constancia" variante="peligro" :cargando="enviandoAnulacion">
          {{ anulacion.boton }}
        </BotonBase>
      </template>
      <template v-else>
        <span v-if="sePuedeTocar" v-permiso="'libro-de-ventas.retenciones.constancias'" class="contents">
          <BotonBase variante="secundario" @click="emit('pedirAnulacion')">{{ textos.anular }}</BotonBase>
        </span>
        <BotonBase @click="emit('cerrar')">Cerrar</BotonBase>
      </template>
    </template>
  </VentanaModal>
</template>
