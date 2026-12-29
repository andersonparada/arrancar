<script setup lang="ts">
import { Undo2 } from 'lucide-vue-next';
import { computed } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import FormularioDeDevolucion from '../componentes/devoluciones-de-venta/FormularioDeDevolucion.vue';
import VentanaDeSegundaPersona from '../componentes/VentanaDeSegundaPersona.vue';
import { textoDeDevolver } from '../composables/devoluciones-de-venta/hay-que-devolver';
import { usarDevolverVenta } from '../composables/devoluciones-de-venta/usar-devolver-venta';

const props = defineProps<{ ventaId: string }>();
const router = useRouter();
const pantalla = usarDevolverVenta(props.ventaId);
const { preparada, edicion, reparto, errores, cargando, motivoDelRechazo } = pantalla;
const laVenta = { name: 'cuentas-por-cobrar.venta', params: { ventaId: props.ventaId } };
const titulo = computed(() => textoDeDevolver(preparada.value?.datos.lineas ?? []));
const descripcion = computed(() => {
  const venta = preparada.value?.venta;
  return venta ? `Venta ${venta.numeroImpreso ?? venta.numero} de ${venta.nombreDelCliente}.` : '';
});

async function devolver(): Promise<void> {
  const creada = await pantalla.devolver();
  if (creada)
    await router.replace({ name: 'cuentas-por-cobrar.devolucion-de-venta', params: { devolucionId: creada.id } });
}
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina
      :titulo="titulo"
      :descripcion="descripcion"
      :volver="{ texto: 'Volver a la venta', ruta: laVenta }"
    />
    <p v-if="cargando" role="status" class="text-sm text-tierra-500">Revisando la venta…</p>
    <EstadoVacio
      v-else-if="!preparada || !edicion"
      :icono="Undo2"
      titulo="No se puede devolver de esta venta"
      :descripcion="motivoDelRechazo || 'No se pudo abrir la venta. Vuelva a intentarlo.'"
    >
      <RouterLink class="font-medium underline" :to="laVenta">Volver a la venta</RouterLink>
    </EstadoVacio>
    <FormularioDeDevolucion
      v-else
      v-model="edicion"
      :preparada="preparada"
      :reparto="reparto!"
      :toda-la-venta="pantalla.todaLaVenta.value"
      :errores="errores"
      :enviando="pantalla.enviando.value"
      :soporte="pantalla.soporte"
      @todo="pantalla.devolverTodo"
      @devolver="devolver"
    />
    <VentanaDeSegundaPersona :autorizacion="pantalla.autorizacion" />
  </div>
</template>
