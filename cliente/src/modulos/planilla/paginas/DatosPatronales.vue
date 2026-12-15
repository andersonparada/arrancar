<script setup lang="ts">
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AvisosDeLaEmpresa from '../componentes/datos-patronales/AvisosDeLaEmpresa.vue';
import CamposDeDatosPatronales from '../componentes/datos-patronales/CamposDeDatosPatronales.vue';
import SeccionDeAsuetosDeEmpresa from '../componentes/asuetos-de-empresa/SeccionDeAsuetosDeEmpresa.vue';
import SeccionDeFiestasLocales from '../componentes/fiestas-locales/SeccionDeFiestasLocales.vue';
import { usarDatosPatronales } from '../composables/datos-patronales/usar-datos-patronales';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.datosPatronales;
const sesion = usarSesion();
const { edicion, guardados, cargando, fallo, enviando, errores, guardar } = usarDatosPatronales();
</script>

<template>
  <div class="space-y-6">
    <form class="space-y-4" @submit.prevent="guardar">
      <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />

      <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <TarjetaBase v-else-if="fallo">
        <p class="text-sm text-red-700 dark:text-red-300" role="alert">
          No se pudieron cargar los datos patronales, así que no se pueden editar. Recargue la página para intentar de
          nuevo.
        </p>
      </TarjetaBase>
      <template v-else>
        <p
          v-if="guardados && !guardados.registrados"
          class="text-sm text-tierra-600 dark:text-tierra-300"
          role="status"
        >
          La empresa todavía no registra sus datos patronales: se muestra lo que el sistema supone hasta que los guarde.
        </p>
        <AvisosDeLaEmpresa :avisos="guardados?.avisos ?? []" />
        <fieldset :disabled="!sesion.puede('planilla.datos-patronales.editar')" class="contents">
          <TarjetaBase><CamposDeDatosPatronales v-model="edicion" :errores="errores" /></TarjetaBase>
        </fieldset>
        <div v-permiso="'planilla.datos-patronales.editar'" class="flex justify-end">
          <BotonBase tipo="submit" :cargando="enviando">Guardar</BotonBase>
        </div>
      </template>
    </form>

    <SeccionDeFiestasLocales v-if="sesion.puede('planilla.fiestas-locales.ver')" />
    <SeccionDeAsuetosDeEmpresa v-if="sesion.puede('planilla.asuetos-de-empresa.ver')" />
  </div>
</template>
