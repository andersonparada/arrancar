<script setup lang="ts">
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import CamposDePagoDelPuesto from '../componentes/puestos/CamposDePagoDelPuesto.vue';
import CamposDePuesto from '../componentes/puestos/CamposDePuesto.vue';
import EditorDeConceptosDelPuesto from '../componentes/puestos/EditorDeConceptosDelPuesto.vue';
import { usarFormularioDePuesto } from '../composables/puestos/usar-formulario-de-puesto';
import { VENTANAS_PLANILLA } from '../textos';

/** Alta y edición en página completa; sin `puestoId` es un puesto nuevo. */
const props = defineProps<{ puestoId?: string }>();

const router = useRouter();
const ventana = VENTANAS_PLANILLA.puestos;
const formulario = usarFormularioDePuesto(props.puestoId ?? null);
const { edicion, catalogo, departamentos, cargando, fallo, enviando, verMontos } = formulario;
const volver = props.puestoId
  ? { texto: 'Volver al puesto', ruta: { name: 'planilla.puestos.ficha', params: { puestoId: props.puestoId } } }
  : { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'planilla.puestos' } };

/** Después de guardar se abre la ficha: ahí están los avisos del puesto (p. ej. un salario bajo el mínimo). */
async function guardarYAbrir(): Promise<void> {
  const guardado = await formulario.guardar();
  if (guardado) await router.push({ name: 'planilla.puestos.ficha', params: { puestoId: guardado.id } });
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="guardarYAbrir">
    <EncabezadoPagina :titulo="puestoId ? ventana.editar : ventana.nuevo" :volver="volver" />

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <TarjetaBase v-else-if="fallo">
      <p class="text-sm text-red-700 dark:text-red-300" role="alert">
        No se pudo cargar el puesto, así que no se puede editar. Vuelva a la lista e intente de nuevo.
      </p>
    </TarjetaBase>
    <template v-else>
      <TarjetaBase>
        <h2 class="mb-3 text-base font-semibold">Datos del puesto</h2>
        <CamposDePuesto v-model="edicion" :errores="formulario.errores.value" :departamentos="departamentos" />
      </TarjetaBase>
      <TarjetaBase>
        <h2 class="mb-3 text-base font-semibold">Cómo se paga</h2>
        <CamposDePagoDelPuesto
          v-model="edicion"
          :errores="formulario.errores.value"
          :ver-montos="verMontos"
          @cambiar-tipo="formulario.cambiarTipoDePago"
        />
      </TarjetaBase>
      <TarjetaBase>
        <h2 class="mb-1 text-base font-semibold">Conceptos por omisión</h2>
        <p class="mb-3 text-sm text-tierra-600 dark:text-tierra-300">
          Lo que se paga siempre a quien ocupa el puesto. Cambiar el puesto después no cambia a quienes ya lo ocupan.
        </p>
        <EditorDeConceptosDelPuesto
          v-model="edicion.conceptos"
          :catalogo="catalogo"
          :de-sistema="formulario.deSistema.value"
          :ver-montos="verMontos"
          :proponiendo="formulario.proponiendo.value"
          :errores="formulario.errores.value"
        />
      </TarjetaBase>
    </template>

    <div class="flex justify-end gap-2">
      <BotonBase variante="secundario" @click="router.push(volver.ruta)">Cancelar</BotonBase>
      <BotonBase v-if="!fallo && !cargando" tipo="submit" :cargando="enviando">Guardar</BotonBase>
    </div>
  </form>
</template>
