<script setup lang="ts">
import { Tag } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AvisoDeRetiroDeCarne from '../componentes/salidas/AvisoDeRetiroDeCarne.vue';
import CamposDeVenta from '../componentes/salidas/CamposDeVenta.vue';
import RetiroDeLoElegido from '../componentes/salidas/RetiroDeLoElegido.vue';
import VentanaDeAvisos from '../componentes/salidas/VentanaDeAvisos.vue';
import { usarFormularioDeVenta } from '../composables/salidas/usar-formulario-de-venta';
import { usarResultadoDeRegistro } from '../composables/salidas/usar-resultado-de-registro';
import { VENTANAS_GANADERIA } from '../textos';

/** Registrar una venta de ganado: se marcan los animales y, si alguno está en retiro de carne, se pide el motivo. */
const props = defineProps<{ animalId?: string | null; loteId?: string | null }>();
const f = usarFormularioDeVenta(props.animalId ?? null, props.loteId ?? null);
const resultado = usarResultadoDeRegistro((ventaId) => ({ name: 'ganaderia.ventas.ficha', params: { ventaId } }));
const volver = { texto: `Volver a ${VENTANAS_GANADERIA.ventas.titulo}`, ruta: { name: 'ganaderia.ventas' } };

async function guardar(): Promise<void> {
  const hecho = await f.guardar();
  if (hecho) await resultado.terminar(hecho);
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="guardar">
    <EncabezadoPagina :titulo="VENTANAS_GANADERIA.ventas.nueva" :volver="volver" />
    <CamposDeVenta
      v-model="f.edicion.value"
      :errores="f.errores.value"
      :terceros="f.catalogos.terceros.value"
      :varias-fincas="f.variasFincas.value"
      :unidad-de-peso="f.unidad.value"
      :cabezas="f.lotes"
    />
    <RetiroDeLoElegido v-if="!f.edicion.value.pideForzar" :avisos="f.retiros.value" />
    <AvisoDeRetiroDeCarne
      v-if="f.edicion.value.pideForzar"
      v-model="f.edicion.value"
      :mensaje="f.forzado.mensajeDeRetiro.value"
      :error="f.errores.value.motivo"
    />
    <div class="flex flex-wrap items-center justify-end gap-3">
      <p v-if="f.falta.value" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">{{ f.falta.value }}</p>
      <BotonBase variante="secundario" @click="$router.back()">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        :icono="Tag"
        :variante="f.edicion.value.pideForzar ? 'peligro' : 'primario'"
        :cargando="f.enviando.value"
      >
        {{ f.edicion.value.pideForzar ? 'Vender de todos modos' : 'Revisar y registrar la venta' }}
      </BotonBase>
    </div>
    <VentanaDeAvisos
      :abierta="resultado.abierta.value"
      titulo="Venta registrada"
      :avisos="resultado.avisos.value"
      @continuar="resultado.continuar"
    />
  </form>
</template>
