<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarArchivosDeFactura } from '../../composables/factura-electronica/usar-archivos-de-factura';

/** Con la facturación electrónica apagada, de una factura certificada queda bajar su XML. */
const props = defineProps<{ ventaId: string; clase: string }>();
const { ocupado, hacer } = usarArchivosDeFactura(props.ventaId, 'ficha');
</script>

<template>
  <div :class="clase" class="flex flex-wrap items-center justify-between gap-2">
    <p>Esta factura está certificada. Desde aquí ya no se puede anular ni llevar notas; su XML sigue disponible.</p>
    <BotonBase variante="secundario" pequeno :cargando="ocupado === 'xml'" @click="hacer('xml')">
      XML de la factura
    </BotonBase>
  </div>
</template>
