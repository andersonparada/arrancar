<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { textoDelSalario } from '../../composables/puestos/detalles-de-puesto';
import {
  alternarCondicion,
  cambiaElSalario,
  elegirTodas,
  ordenarVigentes,
  queSePierde,
  resumenDeAplicacion,
  type EdicionDeAplicacion,
} from '../../composables/puestos/edicion-de-aplicacion';
import type { OcupanteDelPuesto, Puesto } from '../../servicios/puestos.api';

/**
 * Llevar lo que hoy dice el puesto (salario, tipo de pago y conceptos; jornada y actividad si se piden) a las
 * condiciones vigentes que se elijan. Las que siguen iguales al puesto vienen marcadas; las ajustadas, no.
 */
const props = defineProps<{
  puesto: Puesto;
  vigentes: OcupanteDelPuesto[];
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; aplicar: [] }>();
const edicion = defineModel<EdicionDeAplicacion>({ required: true });

const ordenadas = computed(() => ordenarVigentes(props.vigentes));
const resumen = computed(() => resumenDeAplicacion(edicion.value, props.vigentes, props.puesto));
const todasMarcadas = computed(() => edicion.value.elegidas.length === props.vigentes.length);
const marcar = (id: string): void => {
  edicion.value.elegidas = alternarCondicion(edicion.value, id);
};
const marcarTodas = (): void => {
  edicion.value.elegidas = elegirTodas(props.vigentes, !todasMarcadas.value);
};
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="`Aplicar «${puesto.nombre}»`" ancha @cerrar="emit('cerrar')">
    <form id="form-aplicar" class="space-y-4" @submit.prevent="emit('aplicar')">
      <p class="text-sm text-tierra-700 dark:text-tierra-200">
        El puesto hoy: {{ textoDelSalario(puesto) }}. Cambiar un puesto no cambia a nadie: aquí elige a quiénes llevar
        lo que dice ahora.
      </p>
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.vigenteDesde"
          etiqueta="Rige desde"
          tipo="date"
          requerido
          :error="errores.vigenteDesde"
        />
        <div class="space-y-3">
          <CampoInterruptor v-model="edicion.llevarJornada" etiqueta="Llevar también la jornada" />
          <CampoInterruptor v-model="edicion.llevarActividad" etiqueta="Llevar también la actividad" />
        </div>
      </div>

      <fieldset>
        <legend class="mb-2 flex w-full flex-wrap items-center justify-between gap-2 text-sm font-medium">
          <span>Condiciones vigentes ({{ edicion.elegidas.length }} de {{ vigentes.length }} elegidas)</span>
          <BotonBase variante="fantasma" pequeno @click="marcarTodas">
            {{ todasMarcadas ? 'Quitar todas' : 'Elegir todas' }}
          </BotonBase>
        </legend>
        <ul
          class="divide-y divide-tierra-100 rounded-xl ring-1 ring-tierra-200 dark:divide-tierra-700 dark:ring-tierra-700"
        >
          <li v-for="vigente in ordenadas" :key="vigente.condicion.id">
            <label class="flex cursor-pointer items-start gap-3 p-3">
              <input
                type="checkbox"
                class="mt-1 size-4 shrink-0 accent-campo-700"
                :checked="edicion.elegidas.includes(vigente.condicion.id)"
                @change="marcar(vigente.condicion.id)"
              />
              <span class="min-w-0 flex-1 text-sm">
                <span class="block font-medium">
                  {{ vigente.trabajadorNombre }}
                  <span class="text-xs font-normal text-tierra-600 dark:text-tierra-300">{{
                    vigente.trabajadorCodigo
                  }}</span>
                </span>
                <span class="block text-tierra-600 dark:text-tierra-300">
                  Desde {{ formatearFecha(vigente.condicion.vigenteDesde) }} · hoy
                  {{ textoDelSalario(vigente.condicion) }}
                </span>
                <span class="mt-1 flex flex-wrap gap-1">
                  <InsigniaBase v-if="vigente.condicion.ajustada" tono="trigo"
                    >Ajustada: perdería {{ queSePierde(puesto) }}</InsigniaBase
                  >
                  <InsigniaBase v-else-if="cambiaElSalario(vigente, puesto)" tono="campo"
                    >Cambiaría su salario</InsigniaBase
                  >
                  <InsigniaBase v-else tono="tierra">Su salario ya es el del puesto</InsigniaBase>
                </span>
              </span>
            </label>
          </li>
        </ul>
        <p v-if="errores.condicionIds" class="mt-1 text-sm text-red-700 dark:text-red-400" role="alert">
          {{ errores.condicionIds }}
        </p>
      </fieldset>

      <p class="rounded-xl bg-tierra-50 p-3 text-sm dark:bg-tierra-900/40" role="status" aria-live="polite">
        {{ resumen }}
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-aplicar" :cargando="enviando" :deshabilitado="!edicion.elegidas.length">
        Aplicar el puesto
      </BotonBase>
    </template>
  </VentanaModal>
</template>
