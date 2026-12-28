<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { usarClienteNuevo } from '../../composables/venta-con-factura/usar-cliente-nuevo';
import type { FacturaEnEdicion } from '../../composables/venta-con-factura/edicion-de-factura';
import type { TipoDeLaFactura } from '../../composables/venta-con-factura/usar-tipo-de-factura';
import type { ClienteDeLaVenta as Cliente } from '../../composables/ventas/usar-cliente-de-la-venta';
import ClienteDeLaVenta from '../ventas/ClienteDeLaVenta.vue';
import DatosDeLaFactura from './DatosDeLaFactura.vue';
import VentanaDeClienteNuevo from './VentanaDeClienteNuevo.vue';

/** La factura impresa y a quién se le hizo. */
const props = defineProps<{
  hoy: string;
  localidades: { id: string; nombre: string }[];
  cajas: { id: string; nombre: string }[];
  errores: Record<string, string>;
  cliente: Cliente;
  tipo: TipoDeLaFactura;
  /** Con una venta sin confirmar, la caja no se cambia. */
  cajaFija?: boolean;
}>();
const factura = defineModel<FacturaEnEdicion>({ required: true });
const cajaId = defineModel<string | null>('cajaId', { required: true });
// Las referencias del composable, sueltas: así la plantilla las escribe sin tocar la prop.
const { buscador, busqueda } = props.cliente;
const { texto, resultados, buscando, buscado } = busqueda;
const nuevo = usarClienteNuevo(props.cliente.elegir);
const { puede, edicion, enviando, errores: erroresDelNuevo } = nuevo;
</script>

<template>
  <TarjetaBase>
    <h2 class="mb-3 font-semibold">La factura</h2>
    <DatosDeLaFactura
      v-model="factura"
      v-model:caja-id="cajaId"
      :hoy="hoy"
      :localidades="localidades"
      :cajas="cajas"
      :errores="errores"
      :tipo="tipo"
      :caja-fija="cajaFija"
    />
    <div class="mt-4">
      <ClienteDeLaVenta
        v-model:buscador="buscador"
        v-model:texto="texto"
        :cliente="cliente.cliente.value"
        obligatorio
        sin-enfocar
        :resultados="resultados"
        :buscando="buscando"
        :buscado="buscado"
        :credito="cliente.credito.value"
        :fallo-de-credito="cliente.fallo.value"
        :puede-registrar="puede"
        @elegir="cliente.elegir"
        @registrar="nuevo.abrir(texto)"
      />
    </div>
    <VentanaDeClienteNuevo
      v-model="edicion"
      :errores="erroresDelNuevo"
      :enviando="enviando"
      @cerrar="nuevo.cerrar"
      @guardar="nuevo.guardar"
    />
  </TarjetaBase>
</template>
