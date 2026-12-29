<script setup lang="ts">
import { computed } from 'vue';
import { SlidersHorizontal } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import DatosDelCambioDeFunciones from '../componentes/funciones/DatosDelCambioDeFunciones.vue';
import InterruptoresDeFunciones from '../componentes/funciones/InterruptoresDeFunciones.vue';
import TarjetaDeInteresPorMora from '../componentes/intereses/TarjetaDeInteresPorMora.vue';
import { resumenDeCambios } from '../composables/funciones/edicion-de-funciones';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFunciones } from '../composables/funciones/usar-funciones';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const sesion = usarSesion();
const pantalla = usarFunciones();
const resumen = computed(() => resumenDeCambios(pantalla.cambios.value));
</script>

<template>
  <div class="max-w-3xl">
    <EncabezadoPagina
      :titulo="VENTANAS_CUENTAS_POR_COBRAR.funciones.titulo"
      descripcion="Elija qué usa su empresa. Lo que apague se oculta del menú y no pierde ningún dato."
    />
    <p v-if="pantalla.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="pantalla.fallo.value"
      :icono="SlidersHorizontal"
      titulo="No se pudieron cargar las funciones"
      descripcion="Revise su conexión e intente de nuevo. Si sigue igual, avise a soporte."
    >
      <BotonBase variante="secundario" @click="pantalla.cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <form v-else class="grid gap-6" novalidate @submit.prevent="pantalla.guardar">
      <InterruptoresDeFunciones
        :funciones="pantalla.funciones.value"
        :deshabilitado="pantalla.enviando.value"
        :modulos="{ bancos: sesion.moduloActivo('bancos'), inventarios: sesion.moduloActivo('inventarios') }"
        @cambiar="pantalla.cambiarFuncion"
      />
      <section v-if="pantalla.hayQueGuardar.value" class="grid gap-4" aria-live="polite">
        <div class="rounded-2xl bg-tierra-100 p-4 text-sm dark:bg-tierra-800">
          <h2 class="mb-2 font-semibold">Lo que va a pasar</h2>
          <ul class="list-disc space-y-1 pl-5">
            <li v-for="linea in resumen" :key="linea">{{ linea }}</li>
          </ul>
        </div>
        <DatosDelCambioDeFunciones v-model="pantalla.datos" :errores="pantalla.errores.value" />
        <div class="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <BotonBase variante="fantasma" :deshabilitado="pantalla.enviando.value" @click="pantalla.descartar">
            Descartar cambios
          </BotonBase>
          <BotonBase tipo="submit" :cargando="pantalla.enviando.value">Guardar cambios</BotonBase>
        </div>
      </section>
    </form>
    <TarjetaDeInteresPorMora
      v-if="
        sesion.puede('cuentas-por-cobrar.intereses.ver') && sesion.config('cuentas-por-cobrar.funciones.cartera', false)
      "
    />
  </div>
</template>
