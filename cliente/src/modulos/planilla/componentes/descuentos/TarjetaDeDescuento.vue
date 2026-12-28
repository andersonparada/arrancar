<script setup lang="ts">
import {
  Ban,
  CircleCheck,
  Coins,
  Copy,
  FilePen,
  FileText,
  Gavel,
  HandCoins,
  HeartHandshake,
  Pencil,
  Undo2,
} from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { AccionesDeDescuento } from '../../composables/descuentos/acciones-de-descuento';
import {
  NOMBRES_DE_CLASE,
  NOMBRES_DE_ESTADO,
  TONOS_DE_ESTADO,
  detallesDeDescuento,
} from '../../composables/descuentos/textos-de-descuentos';
import type { Descuento } from '../../servicios/descuentos.tipos';
import { ENTREGA_NO_LO_DICE } from '../../composables/embargos/textos-del-oficio';
import SolicitudesPendientes from '../embargos/SolicitudesPendientes.vue';

/** Un descuento con su estado, lo cobrado y las acciones que el estado y los permisos dejan hacer. */
defineProps<{ descuento: Descuento; persona: string | null; acciones: AccionesDeDescuento }>();
const emit = defineEmits<{
  corregir: [];
  terminar: [];
  anular: [];
  pagar: [];
  otroIgual: [];
  abonos: [];
  reintegros: [];
  condonaciones: [];
  resoluciones: [];
  corregirOrden: [];
}>();
</script>

<template>
  <TarjetaBase class="flex h-full flex-col gap-3">
    <div class="flex items-start justify-between gap-2">
      <p class="min-w-0 font-semibold">{{ NOMBRES_DE_CLASE[descuento.clase] }}</p>
      <InsigniaBase :tono="TONOS_DE_ESTADO[descuento.estado]">{{ NOMBRES_DE_ESTADO[descuento.estado] }}</InsigniaBase>
    </div>
    <dl class="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
      <div
        v-for="detalle in detallesDeDescuento(descuento, persona)"
        :key="detalle.etiqueta"
        class="min-w-0"
        :class="{ 'col-span-2': detalle.largo }"
      >
        <dt class="text-xs text-tierra-500">{{ detalle.etiqueta }}</dt>
        <dd class="wrap-break-word">{{ detalle.valor }}</dd>
      </div>
    </dl>
    <p v-if="descuento.estado === 'por_pagar'" class="rounded-lg bg-trigo-300/30 p-2 text-xs dark:bg-trigo-500/10">
      Esperando el pago: no se descuenta hasta que alguien con permiso lo pague.
    </p>
    <div
      v-if="descuento.estado === 'vigente' && descuento.orden?.entregaOrdenada === 'no_lo_dice'"
      class="space-y-1 text-xs text-amber-800 dark:text-amber-200"
    >
      <InsigniaBase tono="trigo">Por aclarar</InsigniaBase>
      <p>{{ ENTREGA_NO_LO_DICE }}</p>
    </div>
    <SolicitudesPendientes
      :pendientes="descuento.solicitudesPendientes"
      :clase="descuento.clase"
      :fecha-de-inicio="descuento.fechaDeInicio"
    />
    <ul v-if="acciones.bloqueos.length" class="space-y-1 text-xs text-tierra-600 dark:text-tierra-300">
      <li v-for="bloqueo in acciones.bloqueos" :key="bloqueo">{{ bloqueo }}</li>
    </ul>
    <div class="mt-auto flex flex-wrap justify-end gap-1">
      <RouterLink
        v-if="acciones.ficha"
        :to="{ name: 'planilla.descuentos.orden', params: { descuentoId: descuento.id } }"
        class="inline-flex min-h-11 items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium text-campo-800 hover:bg-campo-50 focus-visible:outline-2 focus-visible:outline-campo-500 sm:min-h-0 dark:text-campo-300 dark:hover:bg-tierra-800"
      >
        <FileText class="size-4" aria-hidden="true" />Ficha de la orden
      </RouterLink>
      <BotonBase v-if="acciones.pagar" variante="secundario" pequeno :icono="HandCoins" @click="emit('pagar')"
        >Pagar</BotonBase
      >
      <BotonBase v-if="acciones.abonos" variante="secundario" pequeno :icono="Coins" @click="emit('abonos')"
        >Abonos</BotonBase
      >
      <BotonBase v-if="acciones.reintegros" variante="secundario" pequeno :icono="Undo2" @click="emit('reintegros')"
        >Reintegros</BotonBase
      >
      <BotonBase v-if="acciones.resoluciones" variante="secundario" pequeno :icono="Gavel" @click="emit('resoluciones')"
        >Resoluciones</BotonBase
      >
      <BotonBase
        v-if="acciones.corregirOrden"
        variante="fantasma"
        pequeno
        :icono="FilePen"
        @click="emit('corregirOrden')"
        >Corregir datos de la orden</BotonBase
      >
      <BotonBase
        v-if="acciones.condonaciones"
        variante="fantasma"
        pequeno
        :icono="HeartHandshake"
        @click="emit('condonaciones')"
        >Condonaciones</BotonBase
      >
      <BotonBase v-if="acciones.corregir" variante="fantasma" pequeno :icono="Pencil" @click="emit('corregir')"
        >Corregir</BotonBase
      >
      <BotonBase v-if="acciones.terminar" variante="fantasma" pequeno :icono="CircleCheck" @click="emit('terminar')"
        >Terminar</BotonBase
      >
      <BotonBase v-if="acciones.anular" variante="fantasma" pequeno :icono="Ban" @click="emit('anular')"
        >Anular</BotonBase
      >
      <BotonBase v-if="acciones.otroIgual" variante="fantasma" pequeno :icono="Copy" @click="emit('otroIgual')"
        >Registrar otro igual</BotonBase
      >
    </div>
  </TarjetaBase>
</template>
