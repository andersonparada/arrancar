<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { resumenDeDivision, type EdicionDeDivision } from '../../composables/divisiones/edicion-de-division';
import type { AjustesDeSuperficie } from '../../composables/superficie/unidades-de-superficie';
import ParcelasQuePasan from './ParcelasQuePasan.vue';

/**
 * Dividir el ciclo: de qué fecha en adelante, cómo se llama el ciclo nuevo, qué parcelas (y cuánto de cada una) pasan.
 * Antes de confirmar dice qué va a pasar con el costo acumulado y con el presupuesto. El reparto lo hace el servidor.
 */
const props = defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  ciclo: string;
  destinos: OpcionDeRegistro[];
  destinoExigido: boolean;
  ajustes: AjustesDeSuperficie;
  mostrar: (metrosCuadrados: string | null) => string;
  puedeCopiarPresupuesto: boolean;
  hayDestinosPorActivar: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeDivision>({ required: true });

const porcentaje = computed(() => resumenDeDivision(edicion.value.parcelas, props.ajustes.factores).porcentaje);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Dividir el ciclo" ancha @cerrar="emit('cerrar')">
    <form id="form-division" class="space-y-5" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Parte de «{{ ciclo }}» sigue como un ciclo nuevo, por ejemplo cuando una parte del maíz se vende como elote y el
        resto se deja para grano. Lo gastado hasta la fecha se reparte entre los dos en proporción al área.
      </p>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto v-model="edicion.fecha" etiqueta="Dividido desde" tipo="date" requerido :error="errores.fecha" />
        <div class="space-y-1">
          <CampoSelector
            v-model="edicion.destinoId"
            etiqueta="Destino del ciclo nuevo"
            :opciones="destinos"
            :requerido="destinoExigido"
            :error="errores.destinoId"
          />
          <p v-if="hayDestinosPorActivar" class="text-xs text-tierra-600 dark:text-tierra-300">
            ¿No está el destino que busca?
            <RouterLink
              :to="{ name: 'cultivos.destinos' }"
              class="rounded font-medium underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
            >
              Active otros en Destinos
            </RouterLink>
          </p>
        </div>
        <CampoTexto
          v-model="edicion.codigo"
          etiqueta="Código del ciclo nuevo"
          requerido
          sin-correccion
          :longitud-maxima="20"
          ayuda="Letras, números y guiones. No se repite."
          :error="errores.codigo"
        />
        <CampoTexto
          v-model="edicion.nombre"
          etiqueta="Nombre del ciclo nuevo"
          requerido
          :longitud-maxima="120"
          :error="errores.nombre"
        />
      </div>
      <section class="space-y-3" aria-labelledby="division-parcelas">
        <h3 id="division-parcelas" class="text-base font-semibold">Qué pasa al ciclo nuevo</h3>
        <ParcelasQuePasan v-model="edicion.parcelas" :ajustes="ajustes" :errores="errores" :mostrar="mostrar" />
      </section>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoNumero
          v-model="edicion.produccionEsperada"
          etiqueta="Producción esperada del ciclo nuevo"
          paso="any"
          :error="errores.produccionEsperada"
        />
        <CampoNumero
          v-model="edicion.produccionEsperadaDelOrigen"
          etiqueta="Producción esperada del origen (corregida)"
          paso="any"
          ayuda="Déjela vacía para no cambiarla."
          :error="errores.produccionEsperadaDelOrigen"
        />
      </div>
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones (opcional)"
        multilinea
        contar
        :longitud-maxima="500"
        :error="errores.observaciones"
      />
      <CampoInterruptor
        v-if="puedeCopiarPresupuesto"
        v-model="edicion.copiarPresupuesto"
        etiqueta="Copiar al ciclo nuevo su parte del presupuesto"
        descripcion="El presupuesto de todos los meses se reparte en proporción al área: el ciclo de origen siempre baja la parte que pasa, para que no cuente dos veces. Encendido, el ciclo nuevo recibe esa parte; apagado, nace sin presupuesto (por ejemplo, si la otra parte lleva sus propias labores)."
      />
      <p
        class="rounded-xl bg-campo-50 p-3 text-sm ring-1 ring-campo-200/70 dark:bg-campo-900/30 dark:ring-campo-800"
        role="note"
      >
        <template v-if="porcentaje">
          Va a pasar el <strong>{{ porcentaje }} %</strong> del área y del costo acumulado a la fecha, rubro por rubro,
          al ciclo nuevo. Si se equivoca, la división se puede deshacer mientras el ciclo nuevo no tenga labores,
          insumos ni costos propios.
        </template>
        <template v-else>Elija las parcelas que pasan para ver cuánto del costo acumulado se traslada.</template>
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-division" :cargando="enviando" :deshabilitado="!porcentaje">
        Dividir el ciclo
      </BotonBase>
    </template>
  </VentanaModal>
</template>
