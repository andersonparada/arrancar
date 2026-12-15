<script setup lang="ts">
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AfectacionesDelConcepto from '../componentes/conceptos/AfectacionesDelConcepto.vue';
import CamposDeConcepto from '../componentes/conceptos/CamposDeConcepto.vue';
import VentanaDeAjusteDeAfectaciones from '../componentes/conceptos/VentanaDeAjusteDeAfectaciones.vue';
import { usarAjusteDeAfectaciones } from '../composables/conceptos/usar-ajuste-de-afectaciones';
import { usarFormularioDeConcepto } from '../composables/conceptos/usar-formulario-de-concepto';
import { VENTANAS_PLANILLA } from '../textos';

/** Alta y edición en página completa; sin `conceptoId` es un concepto nuevo. */
const props = defineProps<{ conceptoId?: string }>();

const router = useRouter();
const ventana = VENTANAS_PLANILLA.conceptos;
const formulario = usarFormularioDeConcepto(props.conceptoId ?? null);
const { edicion, concepto, catalogo, cargando, fallo, enviando } = formulario;
const ajuste = usarAjusteDeAfectaciones(concepto);
const volver = { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'planilla.conceptos' } };

async function guardarYVolver(): Promise<void> {
  if (await formulario.guardar()) await router.push(volver.ruta);
}
</script>

<template>
  <div>
    <form class="space-y-4" @submit.prevent="guardarYVolver">
      <EncabezadoPagina :titulo="conceptoId ? ventana.editar : ventana.nuevo" :volver="volver" />

      <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <TarjetaBase v-else-if="fallo">
        <p class="text-sm text-red-700 dark:text-red-300" role="alert">
          No se pudo cargar el concepto, así que no se puede editar. Vuelva a la lista e intente de nuevo.
        </p>
      </TarjetaBase>
      <template v-else>
        <TarjetaBase>
          <CamposDeConcepto v-model="edicion" :errores="formulario.errores.value" :catalogo="catalogo" />
        </TarjetaBase>
        <AfectacionesDelConcepto v-if="concepto" :concepto="concepto" @ajustar="ajuste.abrir" />
      </template>

      <div class="flex justify-end gap-2">
        <BotonBase variante="secundario" @click="router.push(volver.ruta)">Cancelar</BotonBase>
        <BotonBase v-if="!fallo && !cargando" tipo="submit" :cargando="enviando">Guardar</BotonBase>
      </div>
    </form>

    <VentanaDeAjusteDeAfectaciones
      v-model="ajuste.ajuste.value"
      :errores="ajuste.errores.value"
      :enviando="ajuste.enviando.value"
      :cotiza-hoy="concepto?.afectaSeguridadSocial ?? false"
      @cerrar="ajuste.ajuste.value.abierta = false"
      @guardar="ajuste.guardar"
    />
  </div>
</template>
