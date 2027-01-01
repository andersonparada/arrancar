<script setup lang="ts">
import { computed } from 'vue';
import { ReceiptText } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { facturaQueCobra } from '../../composables/facturas/textos-del-cotejo';
import { usarFacturasDeLaOrden } from '../../composables/facturas/usar-facturas-de-la-orden';
import CotejoDeLaOrden from './CotejoDeLaOrden.vue';
import FacturasLigadas from './FacturasLigadas.vue';
import VentanaDeMotivoDeFactura from './VentanaDeMotivoDeFactura.vue';

/** `sePuedeLigar`: la orden ya se envió. Avisa cuando algo cambió para que la ficha se vuelva a leer. */
const props = defineProps<{ ordenId: string; moneda: string; sePuedeLigar: boolean }>();
const emit = defineEmits<{ cambio: [] }>();
const sesion = usarSesion();
const conPrecios = sesion.puede('compras.ordenes.ver-precios');
const puedeLigar = sesion.puede('compras.facturas.ligar') && conPrecios;
const puedeAceptar = sesion.puede('compras.facturas.aceptar-diferencias') && conPrecios;
const { datos, pidiendo, confirmar, enviando, errores } = usarFacturasDeLaOrden(props.ordenId, () => emit('cambio'));
const queCobra = computed(() => facturaQueCobra(datos.value.facturas));
const conBoton = computed(() => puedeLigar && props.sePuedeLigar);
const ligarEnBodega = ({ ligaId }: { ligaId: string }) =>
  (pidiendo.value = { accion: 'bodega', ligaId, clave: crypto.randomUUID() });
const aceptar = () => (pidiendo.value = { accion: 'aceptar', documentoId: queCobra.value!.documentoId });
</script>

<template>
  <TarjetaBase v-if="datos.facturas.length || conBoton">
    <div class="flex flex-col gap-3">
      <h2 class="text-sm font-medium">Facturas</h2>
      <CotejoDeLaOrden
        v-if="datos.cotejo"
        :cotejo="datos.cotejo"
        :moneda="moneda"
        :se-puede-aceptar="puedeAceptar && queCobra !== undefined"
        @aceptar="aceptar"
      />
      <FacturasLigadas
        :facturas="datos.facturas"
        :se-puede-desligar="puedeLigar"
        @desligar="(factura) => (pidiendo = { accion: 'desligar', ligaId: factura.ligaId })"
        @ligar-en-bodega="ligarEnBodega"
      />
      <RouterLink
        v-if="conBoton"
        :to="{ name: 'compras.ordenes.facturar', params: { ordenId } }"
        class="inline-flex items-center gap-1.5 self-start py-2 text-sm font-medium underline"
      >
        <ReceiptText class="size-4" aria-hidden="true" /> Llegó la factura
      </RouterLink>
    </div>
    <VentanaDeMotivoDeFactura
      :pedido="pidiendo"
      :enviando="enviando"
      :error="errores.motivo"
      @guardar="confirmar"
      @cerrar="pidiendo = null"
    />
  </TarjetaBase>
</template>
