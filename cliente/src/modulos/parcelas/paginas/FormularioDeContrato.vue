<script setup lang="ts">
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import CamposDeContrato from '../componentes/contratos/CamposDeContrato.vue';
import { usarFormularioDeContrato } from '../composables/contratos/usar-formulario-de-contrato';
import { VENTANAS_PARCELAS } from '../textos';

/** Alta y edición en página completa; sin `contratoId` es un contrato nuevo. */
const props = defineProps<{ contratoId?: string }>();

const router = useRouter();
const ventana = VENTANAS_PARCELAS.contratos;
const formulario = usarFormularioDeContrato(props.contratoId ?? null);
const { edicion, cargando, enviando, fallo } = formulario;
const volver = props.contratoId
  ? {
      texto: 'Volver al contrato',
      ruta: { name: 'parcelas.contratos.ficha', params: { contratoId: props.contratoId } },
    }
  : { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'parcelas.contratos' } };

async function guardarYVerFicha(): Promise<void> {
  const guardado = await formulario.guardar();
  if (guardado) await router.push({ name: 'parcelas.contratos.ficha', params: { contratoId: guardado.id } });
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="guardarYVerFicha">
    <EncabezadoPagina :titulo="contratoId ? ventana.editar : ventana.nuevo" :volver="volver" />

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <TarjetaBase v-else-if="fallo">
      <p class="text-sm text-red-700 dark:text-red-300" role="alert">
        No se pudo cargar el contrato, así que no se puede editar. Vuelva al contrato e intente de nuevo.
      </p>
    </TarjetaBase>
    <TarjetaBase v-else>
      <CamposDeContrato
        v-model="edicion"
        :errores="formulario.errores.value"
        :referencias="formulario.referencias"
        :cubiertas="formulario.cubiertas.value"
      />
    </TarjetaBase>

    <div class="flex justify-end gap-2">
      <BotonBase variante="secundario" @click="router.push(volver.ruta)">Cancelar</BotonBase>
      <BotonBase v-if="!fallo" tipo="submit" :cargando="enviando">Guardar</BotonBase>
    </div>
  </form>
</template>
