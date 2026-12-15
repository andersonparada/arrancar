<script setup lang="ts">
import { reactive } from 'vue';
import { Milk } from 'lucide-vue-next';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AvisoDeHembrasEnRetiro from '../componentes/leche/AvisoDeHembrasEnRetiro.vue';
import AvisosDelOrdeno from '../componentes/leche/AvisosDelOrdeno.vue';
import FormularioDeOrdeno from '../componentes/leche/FormularioDeOrdeno.vue';
import ListaDeOrdenos from '../componentes/leche/ListaDeOrdenos.vue';
import { usarFormularioDeOrdeno } from '../composables/leche/usar-formulario-de-ordeno';
import { DIAS_DE_ORDENOS_RECIENTES, usarOrdenosDeLaFinca } from '../composables/leche/usar-ordenos-de-la-finca';
import { VENTANAS_GANADERIA } from '../textos';

/** El ordeño del día: elegir la finca, anotar la leche con sus destinos y entregas, y corregir los de los últimos días. */
const ventana = VENTANAS_GANADERIA.ordeno;
const { catalogos, localidadId, ordenos, enRetiro, cargar } = usarOrdenosDeLaFinca();
const f = reactive(usarFormularioDeOrdeno(localidadId, cargar));
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />
    <TarjetaBase>
      <CampoSelector v-model="localidadId" etiqueta="Finca" :opciones="catalogos.fincas.value" requerido />
    </TarjetaBase>

    <EstadoVacio
      v-if="!localidadId"
      :icono="Milk"
      titulo="Elija la finca que se ordeñó"
      descripcion="Con la finca elegida aparece el formulario del ordeño y los ordeños de los últimos días."
    />
    <template v-else>
      <AvisoDeHembrasEnRetiro :cantidad="enRetiro ?? 0" />
      <AvisosDelOrdeno :avisos="f.avisosDelServidor" @cerrar="f.avisosDelServidor = []" />
      <FormularioDeOrdeno
        v-model="f.edicion"
        :especies="f.especies"
        :compradores="catalogos.terceros.value"
        :errores="f.errores"
        :reparto="f.reparto"
        :enviando="f.enviando"
        :falta="f.falta"
        @guardar="f.guardar"
        @cancelar="f.cancelarCorreccion"
      />
      <ListaDeOrdenos
        :ordenos="ordenos"
        :dias="DIAS_DE_ORDENOS_RECIENTES"
        :corrigiendo-id="f.edicion.id"
        @corregir="f.corregir"
        @eliminar="f.eliminar"
      />
    </template>
  </div>
</template>
