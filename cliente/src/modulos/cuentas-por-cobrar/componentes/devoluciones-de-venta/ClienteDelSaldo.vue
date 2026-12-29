<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { BusquedaDelClienteDelSaldo } from '../../composables/devoluciones-de-venta/usar-cliente-del-saldo';
import type { ClienteDeCaja } from '../../servicios/tipos-de-pagos-en-caja';
import BuscadorDeCliente from '../pagos-en-caja/BuscadorDeCliente.vue';

/** A nombre de quién queda el saldo a favor de una venta sin cliente. */
const props = defineProps<{ busqueda: BusquedaDelClienteDelSaldo; puedeBuscar: boolean; error?: string | undefined }>();
const cliente = defineModel<ClienteDeCaja | null>({ required: true });
const escribir = (texto: string) => {
  const { busqueda } = props;
  busqueda.texto.value = texto;
};
/** Enter al buscar no debe registrar la devolución. */
function sinDevolverAlBuscar(evento: KeyboardEvent): void {
  if (evento.target instanceof HTMLInputElement) evento.preventDefault();
}
</script>

<template>
  <TarjetaBase class="space-y-2" @keydown.enter="sinDevolverAlBuscar">
    <h2 class="font-semibold">A nombre de quién queda el saldo</h2>
    <p v-if="cliente" class="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span
        >Cliente: <strong class="break-words">{{ cliente.nombre }}</strong></span
      >
      <BotonBase variante="secundario" pequeno @click="cliente = null">Cambiar</BotonBase>
    </p>
    <BuscadorDeCliente
      v-else-if="puedeBuscar"
      :model-value="busqueda.texto.value"
      etiqueta="Cliente que devuelve"
      sin-enfocar
      :resultados="busqueda.resultados.value"
      :buscando="busqueda.buscando.value"
      :buscado="busqueda.buscado.value"
      @update:model-value="escribir"
      @elegir="cliente = $event"
    />
    <p v-else class="text-sm" role="note">
      Para buscar clientes hace falta el permiso de vender: pida a quien lo tenga que registre esta devolución.
    </p>
    <p v-if="error && !cliente" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
  </TarjetaBase>
</template>
