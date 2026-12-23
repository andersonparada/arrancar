<script setup lang="ts">
import { Search } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type {
  CampoDeCartera,
  ErroresDeCartera,
  FiltrosDeCartera,
} from '../../composables/reportes-de-cartera/definiciones-de-cartera';
import {
  OPCIONES_DE_BASE,
  OPCIONES_DE_CLASE,
  OPCIONES_DE_FORMA_DEL_REPORTE,
  OPCIONES_DE_MEDIO_DEL_REPORTE,
} from '../../composables/reportes-de-cartera/opciones-de-cartera';

/** Los filtros de un reporte de cartera: solo los `campos` que pide. Enter o «Ver reporte» lo arma. */
defineProps<{
  campos: CampoDeCartera[];
  errores: ErroresDeCartera;
  cargando: boolean;
  opcionesDeClientes: OpcionBuscable<string>[];
  opcionesDeCuentas: OpcionBuscable<string>[];
  conClientes: boolean;
  conCuentas: boolean;
}>();
const emit = defineEmits<{ generar: [] }>();
const filtros = defineModel<FiltrosDeCartera>({ required: true });
</script>

<template>
  <TarjetaBase class="print:hidden">
    <form class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" role="search" @submit.prevent="emit('generar')">
      <CampoSelector
        v-if="campos.includes('clienteId')"
        v-model="filtros.clienteId"
        etiqueta="Cliente"
        :opciones="opcionesDeClientes"
        :error="errores.clienteId"
        :deshabilitado="!conClientes"
        :ayuda="conClientes ? undefined : 'Pida permiso para ver los clientes para poder escogerlos.'"
        class="sm:col-span-2"
      />
      <CampoTexto v-if="campos.includes('corte')" v-model="filtros.corte" etiqueta="Fecha de corte" tipo="date" />
      <CampoTexto
        v-if="campos.includes('desde')"
        v-model="filtros.desde"
        etiqueta="Desde"
        tipo="date"
        :error="errores.desde"
      />
      <CampoTexto v-if="campos.includes('hasta')" v-model="filtros.hasta" etiqueta="Hasta" tipo="date" />
      <CampoSelector
        v-if="campos.includes('clase')"
        v-model="filtros.clase"
        etiqueta="Clase"
        :opciones="OPCIONES_DE_CLASE"
      />
      <CampoSelector
        v-if="campos.includes('por')"
        v-model="filtros.por"
        etiqueta="Contar los días desde"
        :opciones="OPCIONES_DE_BASE"
      />
      <CampoTexto
        v-if="campos.includes('dias')"
        v-model="filtros.dias"
        etiqueta="Vencen en los próximos (días)"
        tipo="number"
        :error="errores.dias"
      />
      <CampoSelector
        v-if="campos.includes('forma')"
        v-model="filtros.forma"
        etiqueta="Forma"
        :opciones="OPCIONES_DE_FORMA_DEL_REPORTE"
      />
      <CampoSelector
        v-if="campos.includes('medio')"
        v-model="filtros.medio"
        etiqueta="Medio"
        :opciones="OPCIONES_DE_MEDIO_DEL_REPORTE"
      />
      <CampoSelector
        v-if="campos.includes('cuentaBancariaId') && conCuentas"
        v-model="filtros.cuentaBancariaId"
        etiqueta="Cuenta bancaria"
        :opciones="opcionesDeCuentas"
      />
      <CampoInterruptor
        v-if="campos.includes('mostrarAnulados')"
        v-model="filtros.mostrarAnulados"
        etiqueta="Mostrar anulados"
        descripcion="Cada hecho anulado y su anulación."
        class="sm:col-span-2"
      />
      <CampoInterruptor
        v-if="campos.includes('incluirSinVencer')"
        v-model="filtros.incluirSinVencer"
        etiqueta="Incluir los que aún no llegan a su fecha"
        descripcion="Los anticipos cuyo servicio todavía no toca."
        class="sm:col-span-2"
      />
      <div class="flex items-end">
        <BotonBase tipo="submit" :icono="Search" :cargando="cargando" class="w-full sm:w-auto">Ver reporte</BotonBase>
      </div>
    </form>
  </TarjetaBase>
</template>
