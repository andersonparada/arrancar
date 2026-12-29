<script setup lang="ts">
import { reactive } from 'vue';
import { Inbox, Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import LoAparte from '../componentes/contra-real/LoAparte.vue';
import SeccionDeComoVa from '../componentes/contra-real/SeccionDeComoVa.vue';
import { usarComoVa } from '../composables/contra-real/usar-como-va';
import { AYUDA_PRESUPUESTOS } from '../ayuda';
import { VENTANAS_PRESUPUESTOS } from '../textos';

const ventana = VENTANAS_PRESUPUESTOS.comoVa;
const v = reactive(usarComoVa());
const PERMISOS = { exportar: 'presupuestos.presupuestos.exportar' };
const imprimir = (): void => window.print();
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina
      :titulo="ventana.titulo"
      :descripcion="ventana.descripcion"
      :ayuda="AYUDA_PRESUPUESTOS.comoVa"
      class="print:hidden"
    >
      <template v-if="v.reporte">
        <AccionesDeIntercambio :permisos="PERMISOS" @exportar="v.exportar" />
        <BotonBase variante="secundario" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
      </template>
    </EncabezadoPagina>
    <EstadoVacio
      v-if="v.sinPresupuestos"
      :icono="Inbox"
      titulo="Todavía no hay presupuestos"
      descripcion="Haga uno en Presupuestos y aquí verá cuánto lleva gastado."
    />
    <template v-else>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 print:hidden">
        <CampoSelector v-model="v.elegido" etiqueta="Presupuesto" :opciones="v.opciones" />
        <CampoSelector v-model="v.periodo" etiqueta="Qué ver" :opciones="v.periodos" />
      </div>
      <EncabezadoDeImpresion :titulo="ventana.titulo" :lineas="v.lineas" />
      <p v-if="v.cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <EstadoVacio v-else-if="v.fallo" :icono="Inbox" titulo="No se pudo cargar">
        <BotonBase variante="secundario" @click="v.reintentar">Intentar otra vez</BotonBase>
      </EstadoVacio>
      <template v-else-if="v.reporte">
        <p v-if="v.presupuesto?.estado === 'borrador'" class="text-sm font-medium" role="status">
          Este presupuesto es un borrador: todavía puede cambiar.
        </p>
        <p v-if="!v.secciones.length && !v.aparte.length" class="text-sm text-tierra-600 dark:text-tierra-300">
          No hay nada presupuestado ni gastado {{ v.periodo === 'todo' ? 'todavía' : 'en ese mes' }}.
        </p>
        <SeccionDeComoVa v-for="seccion in v.secciones" :key="seccion.mide" :seccion="seccion" />
        <LoAparte :aparte="v.aparte" :avisos="v.reporte.avisos" />
      </template>
    </template>
  </div>
</template>
