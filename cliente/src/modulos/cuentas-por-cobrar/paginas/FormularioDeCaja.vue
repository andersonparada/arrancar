<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import CamposDeCaja from '../componentes/cajas/CamposDeCaja.vue';
import { usarFormularioDeCaja } from '../composables/cajas/usar-formulario-de-caja';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

/** Alta y edición en página completa; sin `cajaId` es una caja nueva. */
const props = defineProps<{ cajaId?: string }>();

const router = useRouter();
const ventana = VENTANAS_CUENTAS_POR_COBRAR.cajas;
const { edicion, cargando, fallo, recargar, enviando, errores, referencias, conflicto, guardar } = usarFormularioDeCaja(
  props.cajaId ?? null,
);
const volver = props.cajaId
  ? { texto: 'Volver a la ficha', ruta: { name: 'cuentas-por-cobrar.cajas.ficha', params: { cajaId: props.cajaId } } }
  : { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'cuentas-por-cobrar.cajas' } };

async function guardarYVerFicha(): Promise<void> {
  const guardada = await guardar();
  if (guardada) await router.push({ name: 'cuentas-por-cobrar.cajas.ficha', params: { cajaId: guardada.id } });
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="guardarYVerFicha">
    <EncabezadoPagina :titulo="cajaId ? ventana.editar : ventana.nuevo" :volver="volver" />

    <p
      v-if="conflicto"
      role="alert"
      class="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
    >
      {{ conflicto }}
    </p>
    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="fallo"
      :icono="TriangleAlert"
      titulo="No se pudo cargar la caja"
      descripcion="No se guardó nada. Para no borrar los datos de la caja, el formulario no se muestra hasta que carguen. Vuelva a intentarlo."
      role="alert"
    >
      <BotonBase variante="secundario" @click="recargar">Reintentar</BotonBase>
    </EstadoVacio>
    <TarjetaBase v-else>
      <CamposDeCaja
        v-model="edicion"
        :errores="errores"
        :opciones="referencias.opciones.value"
        :puede-elegir-localidad="referencias.puedeElegirLocalidad"
        :puede-elegir-bodega="referencias.puedeElegirBodega"
      />
    </TarjetaBase>

    <div class="flex justify-end gap-2">
      <BotonBase variante="secundario" @click="router.push(volver.ruta)">Cancelar</BotonBase>
      <BotonBase tipo="submit" :cargando="enviando" :deshabilitado="cargando || fallo">Guardar</BotonBase>
    </div>
  </form>
</template>
