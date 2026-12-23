<script setup lang="ts">
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import CamposDeContratista from '../componentes/cuadrillas/CamposDeContratista.vue';
import CamposDeCuadrilla from '../componentes/cuadrillas/CamposDeCuadrilla.vue';
import CamposDeCuadrillaPropia from '../componentes/cuadrillas/CamposDeCuadrillaPropia.vue';
import ElegirClaseDeCuadrilla from '../componentes/cuadrillas/ElegirClaseDeCuadrilla.vue';
import { usarFormularioDeCuadrilla } from '../composables/cuadrillas/usar-formulario-de-cuadrilla';
import { VENTANAS_PLANILLA } from '../textos';

/** Alta y edición en página completa; sin `cuadrillaId` es una cuadrilla nueva. */
const props = defineProps<{ cuadrillaId?: string }>();

const router = useRouter();
const ventana = VENTANAS_PLANILLA.cuadrillas;
const formulario = usarFormularioDeCuadrilla(props.cuadrillaId ?? null);
const { edicion, listas, errores, cargando, fallo, enviando, verMontos } = formulario;
const volver = props.cuadrillaId
  ? {
      texto: 'Volver a la cuadrilla',
      ruta: { name: 'planilla.cuadrillas.ficha', params: { cuadrillaId: props.cuadrillaId } },
    }
  : { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'planilla.cuadrillas' } };

async function guardarYAbrir(): Promise<void> {
  const id = await formulario.guardar();
  if (id) await router.push({ name: 'planilla.cuadrillas.ficha', params: { cuadrillaId: id } });
}
</script>

<template>
  <form class="space-y-4" novalidate @submit.prevent="guardarYAbrir">
    <EncabezadoPagina :titulo="cuadrillaId ? ventana.editar : ventana.nueva" :volver="volver" />
    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <p v-else-if="fallo" class="text-sm text-red-700 dark:text-red-300" role="alert">
      No se pudo cargar la cuadrilla. Vuelva a la lista e intente de nuevo.
    </p>
    <template v-else>
      <TarjetaBase>
        <ElegirClaseDeCuadrilla v-model="edicion.clase" :deshabilitado="!!cuadrillaId" :error="errores.clase" />
      </TarjetaBase>
      <template v-if="edicion.clase">
        <TarjetaBase>
          <CamposDeCuadrilla v-model="edicion" :errores="errores" :localidades="listas.localidades.value" />
        </TarjetaBase>
        <TarjetaBase>
          <CamposDeCuadrillaPropia
            v-if="edicion.clase === 'propia'"
            v-model="edicion"
            :errores="errores"
            :encargado-obligatorio="formulario.encargadoObligatorio"
            :listas="{
              grupos: listas.grupos.value,
              puestos: listas.puestos.value,
              trabajadores: listas.trabajadores.value,
              conceptos: listas.conceptos.value,
            }"
          />
          <CamposDeContratista
            v-else
            v-model="edicion"
            :errores="errores"
            :terceros="listas.terceros.value"
            :motivos="formulario.motivos.value"
            :ver-montos="verMontos"
            :pide-desde="formulario.pideDesde.value"
          />
        </TarjetaBase>
      </template>
    </template>
    <div class="flex justify-end gap-2">
      <BotonBase variante="secundario" @click="router.push(volver.ruta)">Cancelar</BotonBase>
      <BotonBase v-if="!fallo && !cargando" tipo="submit" :deshabilitado="!edicion.clase" :cargando="enviando">
        Guardar
      </BotonBase>
    </div>
  </form>
</template>
