<script setup lang="ts">
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import CamposDeLote from '../componentes/lotes/CamposDeLote.vue';
import { usarFormularioDeLote } from '../composables/lotes/usar-formulario-de-lote';
import { VENTANAS_GANADERIA } from '../textos';

/** Registro y corrección en página completa; sin `loteId` es un lote nuevo. */
const props = defineProps<{ loteId?: string }>();

const router = useRouter();
const ventana = VENTANAS_GANADERIA.lotes;
const formulario = usarFormularioDeLote(props.loteId ?? null);
const { edicion, cargando, enviando, errores, guardar, fincas, terceros, instalaciones, habilitadas, unidad } =
  formulario;
const volver = props.loteId
  ? { texto: 'Volver al lote', ruta: { name: 'ganaderia.lotes.ficha', params: { loteId: props.loteId } } }
  : { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'ganaderia.lotes' } };

async function guardarYVerFicha(): Promise<void> {
  const guardado = await guardar();
  if (guardado) await router.push({ name: 'ganaderia.lotes.ficha', params: { loteId: guardado.id } });
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="guardarYVerFicha">
    <EncabezadoPagina :titulo="loteId ? ventana.editar : ventana.nuevo" :volver="volver" />

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <TarjetaBase v-else>
      <CamposDeLote
        v-model="edicion"
        :errores="errores"
        :fincas="fincas"
        :terceros="terceros"
        :instalaciones="instalaciones"
        :habilitadas="habilitadas"
        :unidad="unidad"
      />
    </TarjetaBase>

    <div class="flex justify-end gap-2">
      <BotonBase variante="secundario" @click="router.push(volver.ruta)">Cancelar</BotonBase>
      <BotonBase tipo="submit" :cargando="enviando">Guardar</BotonBase>
    </div>
  </form>
</template>
