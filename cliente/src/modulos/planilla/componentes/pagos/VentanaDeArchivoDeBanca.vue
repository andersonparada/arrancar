<script setup lang="ts">
import { Download } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { archivoDeBancaCsv, nombreDelArchivoDeBanca } from '../../composables/pagos/archivo-de-banca';
import type { ArchivoDeBanca } from '../../servicios/pagos.tipos';
import AvisosDelPago from './AvisosDelPago.vue';

/** La lista para cargar en la banca en línea: trae las cuentas completas, así que se pide solo cuando hace falta. */
const props = defineProps<{ archivo: ArchivoDeBanca | null }>();
const emit = defineEmits<{ cerrar: [] }>();

function descargar(): void {
  if (!props.archivo) return;
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(
    new Blob([`\uFEFF${archivoDeBancaCsv(props.archivo)}`], { type: 'text/csv;charset=utf-8' }),
  );
  enlace.download = nombreDelArchivoDeBanca(props.archivo);
  enlace.click();
  URL.revokeObjectURL(enlace.href);
}
</script>

<template>
  <VentanaModal :abierta="archivo !== null" titulo="Lista para la banca en línea" ancha @cerrar="emit('cerrar')">
    <div v-if="archivo" class="space-y-4">
      <AvisosDelPago :avisos="archivo.avisos" titulo="Revise antes de cargar el archivo" />
      <p class="text-sm">
        <strong>{{ archivo.registros }}</strong> {{ archivo.registros === 1 ? 'registro' : 'registros' }} por
        <strong>{{ formatearMonto(archivo.total) }}</strong
        >. Compare estas dos cifras con las que le pida el banco al cargarlo. Esta lista tiene cuentas completas: no la
        comparta.
      </p>
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="text-xs text-tierra-600 dark:text-tierra-300">
            <tr>
              <th class="py-1 pr-3 font-medium">Nombre</th>
              <th class="py-1 pr-3 font-medium">Banco</th>
              <th class="py-1 pr-3 font-medium">Cuenta</th>
              <th class="py-1 text-right font-medium">Monto</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-tierra-200 dark:divide-tierra-700">
            <tr v-for="(renglon, indice) in archivo.renglones" :key="indice">
              <td class="py-1.5 pr-3">{{ renglon.nombre }}</td>
              <td class="py-1.5 pr-3">{{ renglon.banco }}</td>
              <td class="py-1.5 pr-3 tabular-nums">{{ renglon.numeroDeCuenta }}</td>
              <td class="py-1.5 text-right tabular-nums">{{ formatearMonto(renglon.monto) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cerrar</BotonBase>
      <BotonBase :icono="Download" @click="descargar">Descargar CSV</BotonBase>
    </template>
  </VentanaModal>
</template>
