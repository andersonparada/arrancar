<script setup lang="ts">
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { usarFormularioDePlantacion } from '../composables/plantaciones/usar-formulario-de-plantacion';
import { usarAjustesDeSuperficie } from '../composables/superficie/usar-ajustes-de-superficie';
import CamposDePlantacion from '../componentes/plantaciones/CamposDePlantacion.vue';
import { VENTANAS_CULTIVOS } from '../textos';

/** Alta y edición en página completa; sin `plantacionId` es una plantación nueva. */
const props = defineProps<{ plantacionId?: string }>();

const router = useRouter();
const ventana = VENTANAS_CULTIVOS.plantaciones;
const formulario = usarFormularioDePlantacion(props.plantacionId ?? null);
const { edicion, cargando, enviando } = formulario;
const { mostrar } = usarAjustesDeSuperficie();
const volver = props.plantacionId
  ? {
      texto: 'Volver a la ficha',
      ruta: { name: 'cultivos.plantaciones.ficha', params: { plantacionId: props.plantacionId } },
    }
  : { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'cultivos.plantaciones' } };

async function guardarYVerFicha(): Promise<void> {
  const guardada = await formulario.guardar();
  if (guardada) {
    await router.push({ name: 'cultivos.plantaciones.ficha', params: { plantacionId: guardada.id } });
  }
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="guardarYVerFicha">
    <EncabezadoPagina :titulo="plantacionId ? ventana.editar : ventana.nuevo" :volver="volver" />

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <TarjetaBase v-else>
      <CamposDePlantacion
        v-model="edicion"
        :errores="formulario.errores.value"
        :opciones="formulario.opciones.value"
        :nombres="formulario.nombres.value"
        :parcelas="formulario.parcelas.value"
        :ajustes="formulario.ajustes.value"
        :mostrar="mostrar"
      />
    </TarjetaBase>

    <div class="flex justify-end gap-2">
      <BotonBase variante="secundario" @click="router.push(volver.ruta)">Cancelar</BotonBase>
      <BotonBase tipo="submit" :cargando="enviando">Guardar</BotonBase>
    </div>
  </form>
</template>
