<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { resumenDeAnularAjuste } from '../../composables/saldos/usar-anular-ajuste';
import type { AjustesDelDocumento } from '../../composables/saldos/usar-ajustes-del-documento';
import { MAXIMO_DEL_MOTIVO } from '../../textos';
import VentanaDeMotivo from '../VentanaDeMotivo.vue';
import ListaDeAjustes from './ListaDeAjustes.vue';

/** Las diferencias menores de una factura: perdonar lo poco que quedó debiendo, verlas y anularlas. */
const props = defineProps<{ diferencias: AjustesDelDocumento }>();
const { ajustes, maximo, permisos, nuevo, anular } = props.diferencias;
const dinero = (centavos: number): string => formatearMonto(centavosATexto(centavos));
</script>

<template>
  <section v-if="ajustes.length > 0 || (permisos.ajustar.value && maximo > 0)" class="space-y-2">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-sm font-semibold">Diferencias menores</h2>
      <BotonBase v-if="permisos.ajustar.value && maximo > 0" variante="secundario" pequeno @click="nuevo.abrir()">
        Perdonar diferencia
      </BotonBase>
    </div>
    <ListaDeAjustes
      v-if="ajustes.length > 0"
      :ajustes="ajustes"
      :puede-anular="permisos.anularAjuste.value"
      @anular="anular.pedir"
    />
    <VentanaModal :abierta="nuevo.abierta.value" titulo="Perdonar diferencia menor" @cerrar="nuevo.cerrar">
      <form id="form-de-diferencia" class="space-y-4" novalidate @submit.prevent="nuevo.guardar">
        <p class="text-sm" role="note">
          La factura deja de deber este monto sin que entre dinero. No rebaja la venta ni su IVA. Se puede perdonar
          hasta {{ dinero(maximo) }}.
        </p>
        <CampoTexto
          v-model="nuevo.edicion.value.monto"
          etiqueta="Monto que se perdona"
          tipo="number"
          paso="0.01"
          requerido
          :error="nuevo.errores.value.monto"
        />
        <CampoTexto
          v-model="nuevo.edicion.value.motivo"
          etiqueta="Motivo"
          requerido
          multilinea
          :longitud-maxima="MAXIMO_DEL_MOTIVO"
          :error="nuevo.errores.value.motivo"
        />
      </form>
      <template #pie>
        <BotonBase variante="secundario" @click="nuevo.cerrar">Cancelar</BotonBase>
        <BotonBase tipo="submit" form="form-de-diferencia" :cargando="nuevo.enviando.value">Perdonar</BotonBase>
      </template>
    </VentanaModal>
    <VentanaDeMotivo
      v-model="anular.edicion.value"
      :abierta="anular.abierta.value"
      titulo="Anular la diferencia"
      :resumen="anular.elegido.value ? resumenDeAnularAjuste(anular.elegido.value) : ''"
      texto-del-boton="Anular la diferencia"
      :enviando="anular.enviando.value"
      :errores="anular.errores.value"
      @cerrar="anular.cerrar"
      @guardar="anular.guardar"
    />
  </section>
</template>
