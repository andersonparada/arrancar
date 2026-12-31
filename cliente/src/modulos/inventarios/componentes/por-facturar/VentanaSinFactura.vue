<script setup lang="ts">
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { SalidaSinFactura } from '../../servicios/por-facturar.api';

/** Qué documento registrar cuando el proveedor no va a dar factura. */
defineProps<{ abierta: boolean; salida: SalidaSinFactura | null; error: string; consultando: boolean }>();
const total = defineModel<string>('total', { required: true });
const emit = defineEmits<{ cerrar: []; consultar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="No me van a dar factura" @cerrar="emit('cerrar')">
    <form id="form-sin-factura" class="space-y-3 text-sm" novalidate @submit.prevent="emit('consultar')">
      <CampoTexto
        v-model="total"
        etiqueta="¿Cuánto va a pagar en total? (Q)"
        modo-de-entrada="decimal"
        ayuda="Lo que de verdad va a entregar; no se le suma IVA."
        :error="error"
      />
      <div v-if="salida" class="space-y-3" role="status">
        <p>
          Registre
          <strong>{{ salida.documento === 'factura_especial' ? 'una factura especial' : 'un recibo' }}</strong>
          donde registra las compras, con la línea marcada como inventario, y después líguelo a esta entrada desde Por
          recibir.
        </p>
        <p
          v-for="aviso in salida.avisos"
          :key="aviso"
          class="rounded-lg bg-trigo-300/30 px-3 py-2 dark:bg-trigo-500/20"
        >
          {{ aviso }}
        </p>
        <span v-permiso="'libro-de-compras.documentos.crear'">
          <RouterLink
            class="inline-flex min-h-11 items-center font-semibold underline"
            :to="{ name: 'libro-de-compras.documentos.nuevo' }"
          >
            Ir a registrarlo
          </RouterLink>
        </span>
      </div>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cerrar</BotonBase>
      <BotonBase tipo="submit" form="form-sin-factura" :cargando="consultando">Ver qué registrar</BotonBase>
    </template>
  </VentanaModal>
</template>
