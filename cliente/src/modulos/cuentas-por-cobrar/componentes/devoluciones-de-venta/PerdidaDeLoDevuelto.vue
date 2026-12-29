<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { CAUSAS_DE_MERMA } from '../../composables/causas-por-ingrediente';
import type { PerdidaEscrita } from '../../composables/devoluciones-de-venta/lo-hecho-al-momento';
import type { ArchivoSubido } from '../../composables/usar-soporte-de-merma';
import type { IngredienteAlMomento } from '../../servicios/tipos-de-mercaderia';
import CausasPorIngrediente from '../compartido/CausasPorIngrediente.vue';
import SoporteDeLaMerma from '../SoporteDeLaMerma.vue';

/** Lo que «se preparó y se perdió»: por qué, el acta si la hay y quién puede autorizarlo. */
defineProps<{
  ingredientes: IngredienteAlMomento[];
  archivo: ArchivoSubido | null;
  subiendo: boolean;
  puedeAdjuntar: boolean;
}>();
defineEmits<{ subir: [archivo: File]; quitar: [] }>();
const perdida = defineModel<PerdidaEscrita>({ required: true });
</script>

<template>
  <TarjetaBase class="space-y-3">
    <h2 class="font-semibold">Lo que se perdió</h2>
    <p class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100" role="note">
      Lo autoriza otra persona con permiso para devolver ventas y aprobar ajustes de inventario.
    </p>
    <CampoSelector v-model="perdida.causaConcreta" etiqueta="¿Por qué se perdió?" :opciones="CAUSAS_DE_MERMA" />
    <CausasPorIngrediente
      v-if="ingredientes.length > 0"
      v-model="perdida.porIngrediente"
      :ingredientes="ingredientes"
    />
    <SoporteDeLaMerma
      v-model="perdida"
      :archivo="archivo"
      :subiendo="subiendo"
      :puede-adjuntar="puedeAdjuntar"
      @subir="$emit('subir', $event)"
      @quitar="$emit('quitar')"
    />
  </TarjetaBase>
</template>
