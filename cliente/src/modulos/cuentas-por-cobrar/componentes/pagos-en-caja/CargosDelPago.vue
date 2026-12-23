<script setup lang="ts">
import { ListChecks } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DeudaDelCliente } from '../../servicios/tipos-de-pagos-en-caja';
import FilaDeCargoDelPago from './FilaDeCargoDelPago.vue';

/** Lo que debe el cliente, lo más viejo primero, para marcar qué abona y con cuánto. */
defineProps<{
  deuda: DeudaDelCliente | null;
  cargando: boolean;
  fallo: string | null;
  errores: Record<string, string>;
}>();
const aplicado = defineModel<Record<string, string>>({ required: true });
defineEmits<{ repartir: []; reintentar: [] }>();
const actualizar = (id: string, monto: string): void => void (aplicado.value = { ...aplicado.value, [id]: monto });
</script>

<template>
  <div class="space-y-3">
    <p v-if="cargando && !deuda" class="text-sm text-tierra-500" role="status">Buscando lo que debe…</p>
    <div
      v-else-if="fallo"
      class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300"
      role="alert"
    >
      <span>{{ fallo }}</span>
      <BotonBase variante="secundario" pequeno @click="$emit('reintentar')">Reintentar</BotonBase>
    </div>
    <template v-else-if="deuda">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-semibold">
          Debe <span class="tabular-nums">{{ formatearMonto(deuda.saldo) }}</span>
        </h2>
        <BotonBase
          v-if="deuda.cargos.length > 0"
          variante="secundario"
          pequeno
          :icono="ListChecks"
          @click="$emit('repartir')"
        >
          Repartir desde lo más viejo
        </BotonBase>
      </div>
      <p v-if="deuda.cargos.length === 0" class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800">
        No debe nada. Si recibe dinero, quedará como anticipo a su favor.
      </p>
      <ul v-else class="space-y-2">
        <FilaDeCargoDelPago
          v-for="cargo in deuda.cargos"
          :key="cargo.id"
          :cargo="cargo"
          :model-value="aplicado[cargo.id] ?? ''"
          :error="errores[`cargo-${cargo.id}`]"
          @update:model-value="actualizar(cargo.id, $event)"
        />
      </ul>
    </template>
  </div>
</template>
