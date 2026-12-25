<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import {
  ayudaDelMonto,
  cicloElegido,
  faltaParaMarcar,
  textoAntesDeMarcar,
  textoDelCiclo,
  textoDeMesCerrado,
  textoSiFaltaba,
  type EdicionDeYaContado,
} from '../../composables/ya-contado/edicion-de-ya-contado';

/** «Este gasto ya está contado»: en qué siembra y cuánto, diciendo antes lo que va a pasar. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeYaContado>({ required: true });
const ciclo = computed(() => cicloElegido(edicion.value));
const falta = computed(() => faltaParaMarcar(edicion.value));
const ciclos = computed(() => [
  { valor: null, texto: 'Elija una opción' },
  ...(edicion.value.opciones?.ciclos ?? []).map((c) => ({ valor: c.cicloId, texto: `${c.codigo} · ${c.nombre}` })),
]);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Este gasto ya está contado" @cerrar="emit('cerrar')">
    <form v-if="edicion.opciones" id="form-ya-contado" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm">
        Úselo si este gasto ya venía dentro de lo que anotó en «Ya gastado» de la siembra. No se suma otra vez.
      </p>
      <p class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200" role="note">
        Si esta factura ya estaba en su libro de compras anterior, no la marque: pida que quiten la que se registró
        aquí.
      </p>
      <p v-if="!edicion.opciones.ciclos.length" class="text-sm" role="status">
        Ninguna siembra tiene anotado lo que llevaba gastado: anote primero «Ya gastado».
      </p>
      <template v-else>
        <CampoSelector
          v-model="edicion.cicloId"
          etiqueta="Siembra"
          :opciones="ciclos"
          requerido
          :error="errores.cicloId"
        />
        <p v-if="ciclo" class="text-sm text-tierra-600 dark:text-tierra-300">{{ textoDelCiclo(ciclo) }}</p>
        <CampoTexto
          v-model="edicion.monto"
          etiqueta="¿Cuánto de esta compra ya estaba contado?"
          :revisar="errorDeMonto"
          modo-de-entrada="decimal"
          requerido
          :ayuda="ayudaDelMonto(edicion.opciones.conIva)"
          :error="errores.monto"
        />
        <p v-if="textoDeMesCerrado(edicion.opciones)" class="text-sm" role="note">
          {{ textoDeMesCerrado(edicion.opciones) }}
        </p>
        <p v-if="falta" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">{{ falta }}</p>
        <p v-else class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">
          {{ textoAntesDeMarcar(edicion) }}
        </p>
      </template>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ textoSiFaltaba(edicion.opciones.cargaCerrada) }}
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-ya-contado" :cargando="enviando" :deshabilitado="!!falta">
        Ya está contado
      </BotonBase>
    </template>
  </VentanaModal>
</template>
