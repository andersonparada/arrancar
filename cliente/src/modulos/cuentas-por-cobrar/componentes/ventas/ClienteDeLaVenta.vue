<script setup lang="ts">
import { contar } from '@/modulos/core/utilidades/contar';
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CreditoDelCliente } from '../../servicios/mostrador.api';
import type { ClienteDeCaja } from '../../servicios/tipos-de-pagos-en-caja';
import BuscadorDeCliente from '../pagos-en-caja/BuscadorDeCliente.vue';

/** El cliente de la venta: «de mostrador» mientras no se elija otro y, al fiar, lo que debe y su límite. */
const props = defineProps<{
  cliente: ClienteDeCaja | null;
  obligatorio: boolean;
  resultados: ClienteDeCaja[];
  buscando: boolean;
  buscado: boolean;
  credito: CreditoDelCliente | null;
  falloDeCredito: boolean;
  sinEnfocar?: boolean;
  puedeRegistrar?: boolean;
}>();
const buscador = defineModel<boolean>('buscador', { required: true });
const texto = defineModel<string>('texto', { required: true });
defineEmits<{ elegir: [cliente: ClienteDeCaja | null]; registrar: [] }>();
const buscando_ = computed(() => !props.cliente && (buscador.value || props.obligatorio));
const plazo = computed(() => {
  const dias = props.credito?.diasDeCredito;
  return dias === null || dias === undefined ? 'El plazo de la empresa' : `${contar(dias, 'día', 'días')} de plazo`;
});

/** La búsqueda vive dentro del formulario de cobro: Enter al buscar no debe registrar la venta. */
function sinCobrarAlBuscar(evento: KeyboardEvent): void {
  if (evento.target instanceof HTMLInputElement) evento.preventDefault();
}
</script>

<template>
  <div class="space-y-2" @keydown.enter="sinCobrarAlBuscar">
    <BuscadorDeCliente
      v-if="buscando_"
      v-model="texto"
      etiqueta="Cliente"
      :sin-enfocar="sinEnfocar"
      :resultados="resultados"
      :buscando="buscando"
      :buscado="buscado"
      :puede-registrar="puedeRegistrar"
      @elegir="$emit('elegir', $event)"
      @registrar="$emit('registrar')"
    />
    <p v-else class="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span>
        Cliente: <strong class="break-words">{{ cliente?.nombre ?? 'Cliente de mostrador' }}</strong>
      </span>
      <span class="flex gap-2">
        <BotonBase v-if="cliente" variante="secundario" pequeno @click="$emit('elegir', null)">Quitar</BotonBase>
        <BotonBase v-else variante="secundario" pequeno @click="buscador = true">Elegir cliente</BotonBase>
      </span>
    </p>
    <dl v-if="credito" class="grid grid-cols-3 gap-2 rounded-lg bg-tierra-100 p-2 text-sm dark:bg-tierra-800">
      <div>
        <dt class="text-xs text-tierra-600 dark:text-tierra-300">Ya debe</dt>
        <dd class="font-semibold tabular-nums">{{ formatearMonto(credito.saldo) }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-600 dark:text-tierra-300">Límite</dt>
        <dd class="font-semibold tabular-nums">
          {{ credito.limite === null ? 'Sin límite' : formatearMonto(credito.limite) }}
        </dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-600 dark:text-tierra-300">Disponible</dt>
        <dd class="font-semibold tabular-nums">
          {{ credito.disponible === null ? '—' : formatearMonto(credito.disponible) }}
        </dd>
      </div>
      <p class="col-span-3 text-xs text-tierra-600 dark:text-tierra-300">{{ plazo }}</p>
    </dl>
    <p v-if="falloDeCredito" role="status" class="text-sm text-amber-800 dark:text-amber-300">
      No se pudo consultar su crédito; la venta lo revisa de todos modos.
    </p>
  </div>
</template>
