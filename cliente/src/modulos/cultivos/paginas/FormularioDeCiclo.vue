<script setup lang="ts">
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { usarFormularioDeCiclo } from '../composables/ciclos/usar-formulario-de-ciclo';
import { usarAjustesDeSuperficie } from '../composables/superficie/usar-ajustes-de-superficie';
import CamposDeCiclo from '../componentes/ciclos/CamposDeCiclo.vue';
import { VENTANAS_CULTIVOS } from '../textos';

/** Alta y edición en página completa; sin `cicloId` es un ciclo nuevo. */
const props = defineProps<{ cicloId?: string }>();

const router = useRouter();
const ventana = VENTANAS_CULTIVOS.ciclos;
const formulario = usarFormularioDeCiclo(props.cicloId ?? null);
const { edicion, cargando, enviando } = formulario;
const { mostrar } = usarAjustesDeSuperficie();
const volver = props.cicloId
  ? { texto: 'Volver a la ficha', ruta: { name: 'cultivos.ciclos.ficha', params: { cicloId: props.cicloId } } }
  : { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'cultivos.ciclos' } };

async function guardarYVerFicha(): Promise<void> {
  const guardado = await formulario.guardar();
  if (guardado) await router.push({ name: 'cultivos.ciclos.ficha', params: { cicloId: guardado.id } });
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="guardarYVerFicha">
    <EncabezadoPagina :titulo="cicloId ? ventana.editar : ventana.nuevo" :volver="volver" />

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <TarjetaBase v-else>
      <CamposDeCiclo
        v-model="edicion"
        :errores="formulario.errores.value"
        :opciones="formulario.opciones.value"
        :nombres="formulario.nombres.value"
        :parcelas="formulario.parcelas.value"
        :ajustes="formulario.ajustes.value"
        :mostrar="mostrar"
        :modo-destino="formulario.modoDestino.value"
        :con-campana="formulario.conCampana.value"
        :clases-admitidas="formulario.clasesAdmitidas.value"
      />
    </TarjetaBase>

    <div class="flex justify-end gap-2">
      <BotonBase variante="secundario" @click="router.push(volver.ruta)">Cancelar</BotonBase>
      <BotonBase tipo="submit" :cargando="enviando">Guardar</BotonBase>
    </div>
  </form>
</template>
