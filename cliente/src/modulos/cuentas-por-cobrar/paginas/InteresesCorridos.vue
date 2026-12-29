<script setup lang="ts">
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import TablaDeCorridos from '../componentes/intereses/TablaDeCorridos.vue';
import { usarInteresesCorridos } from '../composables/intereses/usar-intereses-corridos';

const pantalla = usarInteresesCorridos();
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina
      titulo="Intereses por mora"
      descripcion="Intereses corridos y sin documentar a una fecha. Es un estimado: Arrancar no hace ninguna partida."
    >
      <AccionesDeIntercambio
        v-if="pantalla.puedeExportar"
        :permisos="{ exportar: 'cuentas-por-cobrar.intereses.exportar' }"
        nombre="a Excel"
        @exportar="pantalla.exportar"
      />
    </EncabezadoPagina>
    <form class="grid items-end gap-3 sm:grid-cols-[1fr_auto_2fr]" @submit.prevent="pantalla.carga.cargar">
      <CampoTexto v-model="pantalla.hasta" etiqueta="Al día (vacío: hoy)" tipo="date" />
      <BotonBase tipo="submit" variante="secundario" :cargando="pantalla.carga.cargando">Ver</BotonBase>
      <CampoSelector
        :model-value="null"
        etiqueta="Intereses y pactos de un cliente"
        :opciones="pantalla.opciones"
        @update:model-value="pantalla.verCliente"
      />
    </form>
    <TablaDeCorridos v-if="pantalla.carga.datos" :corridos="pantalla.carga.datos">
      <template #cliente="{ cargo }">
        <RouterLink
          :to="{ name: 'cuentas-por-cobrar.intereses.cliente', params: { clienteId: cargo.clienteId } }"
          class="font-semibold text-campo-700 underline dark:text-campo-300"
        >
          {{ cargo.clienteNombre }}
        </RouterLink>
      </template>
    </TablaDeCorridos>
  </div>
</template>
