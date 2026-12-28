<script setup lang="ts">
import { HeartCrack } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AvisoDeRetiroDeCarne from '../componentes/salidas/AvisoDeRetiroDeCarne.vue';
import CamposDeBaja from '../componentes/salidas/CamposDeBaja.vue';
import VentanaDeAvisos from '../componentes/salidas/VentanaDeAvisos.vue';
import { usarFormularioDeBaja } from '../composables/salidas/usar-formulario-de-baja';
import { usarResultadoDeRegistro } from '../composables/salidas/usar-resultado-de-registro';
import { VENTANAS_GANADERIA } from '../textos';

/** Dar de baja un animal que no se vende; al guardar, el servidor avisa de lo fiscal y del papel que conviene guardar. */
const props = defineProps<{ animalId?: string | null; loteId?: string | null }>();
const f = usarFormularioDeBaja(props.animalId ?? null, props.loteId ?? null);
const resultado = usarResultadoDeRegistro((bajaId) => ({ name: 'ganaderia.bajas.ficha', params: { bajaId } }));
const volver = { texto: `Volver a ${VENTANAS_GANADERIA.bajas.titulo}`, ruta: { name: 'ganaderia.bajas' } };

async function guardar(): Promise<void> {
  const hecho = await f.guardar();
  if (hecho) await resultado.terminar(hecho);
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="guardar">
    <EncabezadoPagina
      :titulo="f.edicion.value.porCabezas ? 'Dar de baja cabezas' : VENTANAS_GANADERIA.bajas.nueva"
      :volver="volver"
    />
    <CamposDeBaja
      v-model="f.edicion.value"
      :errores="f.errores.value"
      :con-causa="f.conCausa.value"
      :detalle-obligatorio="f.conDetalleObligatorio.value"
      :unidad-de-peso="f.unidad.value"
      :cabezas="f.lotes"
      :categoria-del-animal="f.categoriaDelAnimal.value"
    />
    <AvisoDeRetiroDeCarne
      v-if="f.edicion.value.pideForzar"
      v-model="f.edicion.value"
      :mensaje="f.forzado.mensajeDeRetiro.value"
      :error="f.errores.value.motivo"
    />
    <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <BotonBase variante="secundario" @click="$router.back()">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        :icono="HeartCrack"
        :variante="f.edicion.value.pideForzar ? 'peligro' : 'primario'"
        :cargando="f.enviando.value"
      >
        {{ f.edicion.value.pideForzar ? 'Seguir de todos modos' : 'Revisar y dar de baja' }}
      </BotonBase>
    </div>
    <VentanaDeAvisos
      :abierta="resultado.abierta.value"
      titulo="Baja registrada"
      :avisos="resultado.avisos.value"
      @continuar="resultado.continuar"
    />
  </form>
</template>
