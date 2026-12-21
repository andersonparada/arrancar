<script setup lang="ts">
import { computed } from 'vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import type { Intercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';

/**
 * Excel de los pagos de aguinaldo y Bono 14. Importar solo con la planilla en borrador; ambos botones exigen ver montos
 * (el servidor lo valida igual). Lo importado queda en esta planilla y entra al calcularla.
 */
const props = defineProps<{ excel: Intercambio; puedeImportar: boolean; puedeExportar: boolean }>();
const permisos = computed(() => ({
  exportar: props.puedeExportar ? 'planilla.novedades.exportar' : undefined,
  importar: props.puedeImportar ? 'planilla.novedades.importar' : undefined,
}));
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <AccionesDeIntercambio
      :permisos="permisos"
      nombre="pagos de aguinaldo y Bono 14"
      @exportar="excel.exportar()"
      @importar="excel.abrir"
    />
  </div>
  <VentanaDeImportacion
    :estado="excel.estado"
    titulo="Importar pagos de aguinaldo y Bono 14"
    @elegir="excel.elegir"
    @plantilla="excel.bajarPlantilla"
    @importar="excel.importar"
    @cerrar="excel.cerrar"
  >
    <template #aviso>
      <p class="rounded-xl bg-trigo-300/30 p-3 dark:bg-trigo-500/10">
        Solo para los conceptos de aguinaldo y Bono 14. Las filas quedan en esta planilla: la persona debe ser de su
        grupo y la fecha caer en su período. Si deja vacío el «Período de la prestación», el sistema propone el que
        corresponde a la fecha del pago. No se cargan pagos repetidos ni filas con la columna «Planilla» llena (las del
        archivo exportado). Revise los avisos antes de confirmar.
      </p>
    </template>
  </VentanaDeImportacion>
</template>
