<script setup lang="ts">
import { computed } from 'vue';
import { algunaTiene } from '../../composables/especies';
import { usarEspeciesHabilitadas } from '../../composables/usar-especies-habilitadas';
import CampoDeMoneda from '@/modulos/core/componentes/CampoDeMoneda.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { nombreDeLaUnidad, type UnidadDePeso } from '../../composables/animales/conversion-de-peso';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import type { EdicionDeVenta } from '../../composables/salidas/edicion-de-venta';
import type { LotesPorCabezas } from '../../composables/cabezas/usar-lotes-por-cabezas';
import CabezasQueSeVenden from '../cabezas/CabezasQueSeVenden.vue';
import SelectorDeQueSale from '../cabezas/SelectorDeQueSale.vue';
import SeleccionDeAnimales from '../traslados/SeleccionDeAnimales.vue';

/** Los campos de una venta de ganado: qué animales se venden, a quién y con qué papeles. */
defineProps<{
  errores: Record<string, string>;
  terceros: OpcionDeRegistro[];
  variasFincas: boolean;
  unidadDePeso: UnidadDePeso;
  cabezas: LotesPorCabezas;
}>();
const edicion = defineModel<EdicionDeVenta>({ required: true });
const hoy = hoyEnIso();
const habilitadas = usarEspeciesHabilitadas();
const conAnimales = computed(() => algunaTiene(habilitadas.value, 'porAnimal'));
</script>

<template>
  <div class="space-y-4">
    <TarjetaBase class="space-y-3">
      <h2 class="font-semibold">Qué se vende</h2>
      <SelectorDeQueSale
        v-if="cabezas.lotes.value.length && conAnimales"
        v-model="edicion.porCabezas"
        etiqueta="Qué se vende"
        animales="Animales con arete"
      />
      <CabezasQueSeVenden
        v-if="edicion.porCabezas"
        v-model="edicion.lineas"
        :del-dia="cabezas"
        :error="errores.lineas"
      />
      <template v-else>
        <SeleccionDeAnimales v-model="edicion.animales" :limites="{}" :error="errores.animalIds" />
        <p v-if="variasFincas" class="text-sm font-medium text-trigo-800 dark:text-trigo-300" role="status">
          Los animales marcados están en más de una finca. Una venta sale de una sola finca: haga una venta por finca.
        </p>
      </template>
    </TarjetaBase>

    <TarjetaBase>
      <h2 class="mb-4 font-semibold">La venta</h2>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.fecha"
          etiqueta="Fecha de la venta"
          tipo="date"
          :maximo="hoy"
          requerido
          :error="errores.fecha"
        />
        <CampoSelector
          v-model="edicion.clienteId"
          etiqueta="Comprador"
          :opciones="terceros"
          :error="errores.clienteId"
        />
        <CampoTexto
          v-if="!edicion.clienteId"
          v-model="edicion.cliente"
          etiqueta="Nombre del comprador (si no está en Clientes)"
          :longitud-maxima="150"
          :error="errores.cliente"
        />
        <CampoTexto
          v-model="edicion.guiaDeMovilizacion"
          etiqueta="Guía de movilización"
          sin-correccion
          :longitud-maxima="40"
          :error="errores.guiaDeMovilizacion"
        />
        <CampoTexto
          v-model="edicion.fechaDeLaGuia"
          etiqueta="Fecha de la guía"
          tipo="date"
          :maximo="hoy"
          :error="errores.fechaDeLaGuia"
        />
      </div>
    </TarjetaBase>

    <TarjetaBase>
      <h2 class="mb-1 font-semibold">Peso y precio</h2>
      <p class="mb-4 text-sm text-tierra-600 dark:text-tierra-300">
        Es informativo: el documento de la venta (factura o venta de control) lleva el monto fiscal.
      </p>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.pesoTotal"
          :etiqueta="`Peso total (${unidadDePeso})`"
          modo-de-entrada="decimal"
          sin-correccion
          :error="errores.pesoTotal"
        />
        <CampoDeMoneda v-model="edicion.moneda" :error="errores.moneda" />
        <CampoTexto
          v-model="edicion.precioPorUnidad"
          :etiqueta="`Precio por ${nombreDeLaUnidad(unidadDePeso)}`"
          modo-de-entrada="decimal"
          sin-correccion
          :error="errores.precioPorUnidad ?? errores.precioPorKg"
        />
        <CampoTexto
          v-model="edicion.precioTotal"
          etiqueta="Precio total"
          modo-de-entrada="decimal"
          sin-correccion
          :error="errores.precioTotal"
        />
      </div>
      <CampoTexto
        v-model="edicion.observaciones"
        class="mt-4"
        etiqueta="Observaciones"
        multilinea
        :longitud-maxima="300"
        contar
        :error="errores.observaciones"
      />
    </TarjetaBase>
  </div>
</template>
