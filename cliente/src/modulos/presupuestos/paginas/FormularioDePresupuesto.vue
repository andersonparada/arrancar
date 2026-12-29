<script setup lang="ts">
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import CamposDePresupuesto from '../componentes/presupuestos/CamposDePresupuesto.vue';
import { usarFormularioDePresupuesto } from '../composables/presupuestos/usar-formulario-de-presupuesto';
import { AYUDA_PRESUPUESTOS } from '../ayuda';
import { VENTANAS_PRESUPUESTOS } from '../textos';

/** Alta y edición en página completa; sin `presupuestoId` es un presupuesto nuevo. */
const props = defineProps<{ presupuestoId?: string }>();

const router = useRouter();
const veMontos = usarSesion().puede('presupuestos.presupuestos.ver');
const ventana = VENTANAS_PRESUPUESTOS.presupuestos;
const { edicion, cargando, enviando, errores, guardar } = usarFormularioDePresupuesto(props.presupuestoId ?? null);
const volver = props.presupuestoId
  ? {
      texto: 'Volver a la ficha',
      ruta: { name: 'presupuestos.presupuestos.ficha', params: { presupuestoId: props.presupuestoId } },
    }
  : { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'presupuestos.presupuestos' } };

async function guardarYVerFicha(): Promise<void> {
  const guardado = await guardar();
  if (guardado) await router.push({ name: 'presupuestos.presupuestos.ficha', params: { presupuestoId: guardado.id } });
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="guardarYVerFicha">
    <EncabezadoPagina
      :titulo="presupuestoId ? ventana.editar : ventana.nuevo"
      :volver="volver"
      :ayuda="AYUDA_PRESUPUESTOS.formularioDePresupuesto"
    />

    <p v-if="!veMontos" class="text-sm font-medium" role="alert">
      Para registrar también necesita «Ver presupuestos». Pídalo a quien administra la cuenta.
    </p>
    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <TarjetaBase v-else>
      <CamposDePresupuesto v-model="edicion" :errores="errores" />
    </TarjetaBase>

    <div class="flex justify-end gap-2">
      <BotonBase variante="secundario" @click="router.push(volver.ruta)">Cancelar</BotonBase>
      <BotonBase tipo="submit" :cargando="enviando" :deshabilitado="!veMontos">{{
        presupuestoId ? 'Guardar' : 'Continuar'
      }}</BotonBase>
    </div>
  </form>
</template>
