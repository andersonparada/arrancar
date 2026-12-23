<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import type { EstadoDeLotes } from '../../composables/renta/usar-lotes-del-contrato';
import AvisoDeCiclosDeRenta from './AvisoDeCiclosDeRenta.vue';
import { articuloEsDistinto, numeroDeContrato, type EdicionDeRenta } from '../../composables/renta/edicion-de-renta';
import { dependeDeLaCosecha } from '../../composables/renta/meses-de-renta';
import { OPCIONES_DE_DESTINO_DE_RENTA } from '../../composables/renta/opciones-de-renta';

/** Anotar la renta de un mes que se paga con cosecha: cantidad × precio de venta, a un ciclo o a la bolsa, con el resumen de lo que va a pasar. */
defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  falta: string | null;
  resumen: string;
  meses: OpcionDeRegistro[];
  ciclos: OpcionDeRegistro[];
  rubros: OpcionDeRegistro[];
  articulos: OpcionDeRegistro[];
  avisoDeLotes: string | null;
  estadoDeLotes: EstadoDeLotes;
  /** La unidad de la cantidad y del precio. */
  unidad: string;
}>();
const emit = defineEmits<{ cerrar: []; devengar: []; reintentar: [] }>();
const edicion = defineModel<EdicionDeRenta>({ required: true });
const encabezado = computed(() => {
  const contrato = edicion.value.contrato;
  return contrato ? `Contrato ${numeroDeContrato(contrato)} · ${contrato.contraparte}` : '';
});
const delaCosecha = computed(() => !!edicion.value.contrato && dependeDeLaCosecha(edicion.value.contrato));
const enCiclo = computed(() => delaCosecha.value || edicion.value.destino === 'ciclo');
const ayudaDeCantidad = computed(() => {
  const contrato = edicion.value.contrato;
  if (contrato?.formaDeRenta === 'especie_porcentaje')
    return `Es el ${contrato.porcentajeDeCosecha ?? '—'} % de la cosecha del ciclo en las parcelas del contrato: escriba lo que de verdad se debe; puede ser menos, nunca más.`;
  if (delaCosecha.value) return 'Se anota una vez por cosecha, sin pasar de lo pactado por temporada.';
  return 'Es lo pactado para el período; corríjala si este mes se debe otra cantidad.';
});
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Anotar la renta que se paga con cosecha" @cerrar="emit('cerrar')">
    <form id="form-renta" class="space-y-4" @submit.prevent="emit('devengar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ encabezado }}</p>
      <CampoSelector v-model="edicion.mes" etiqueta="Mes" :opciones="meses" requerido :error="errores.mes" />
      <CampoSelector
        v-if="!delaCosecha"
        v-model="edicion.destino"
        etiqueta="Cargar"
        :opciones="OPCIONES_DE_DESTINO_DE_RENTA"
        requerido
      />
      <p v-else class="text-sm text-tierra-600 dark:text-tierra-300" role="note">
        Esta renta depende de la cosecha: se anota en el ciclo que la produjo, no en la bolsa común.
      </p>
      <CampoSelector
        v-if="enCiclo"
        v-model="edicion.cicloId"
        etiqueta="Ciclo"
        :opciones="ciclos"
        requerido
        :error="errores.cicloId"
      />
      <AvisoDeCiclosDeRenta
        v-if="enCiclo"
        :estado="estadoDeLotes"
        :sin-ciclos="ciclos.length <= 1"
        :aviso-de-lotes="avisoDeLotes"
        @reintentar="emit('reintentar')"
      />
      <CampoSelector v-model="edicion.rubroId" etiqueta="Rubro" :opciones="rubros" requerido :error="errores.rubroId" />
      <CampoSelector
        v-model="edicion.articuloId"
        etiqueta="Producto con el que se paga"
        :opciones="articulos"
        requerido
        :error="errores.articuloId"
      />
      <CampoInterruptor
        v-if="articuloEsDistinto(edicion)"
        v-model="edicion.confirmarArticuloDistinto"
        :etiqueta="'Confirmo que ahora se paga con otro producto'"
        :descripcion="
          edicion.articuloDelContrato
            ? 'No es el producto que dice el contrato.'
            : 'No es el de las rentas anteriores de este contrato.'
        "
      />
      <CampoTexto
        v-model="edicion.cantidad"
        :etiqueta="`Cantidad en ${unidad}`"
        modo-de-entrada="decimal"
        requerido
        :ayuda="ayudaDeCantidad"
        :error="errores.cantidad"
      />
      <CampoTexto
        v-model="edicion.valorUnitario"
        :etiqueta="`Precio de venta hoy por ${unidad} (Q)`"
        modo-de-entrada="decimal"
        requerido
        ayuda="A como se vendería hoy. El costo es la cantidad por este precio; su contador lo llama devengar."
        :error="errores.valorUnitario"
      />
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones"
        multilinea
        contar
        :longitud-maxima="300"
        :error="errores.observaciones"
      />
      <p v-if="resumen" class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">{{ resumen }}</p>
      <p v-else-if="falta" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">{{ falta }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-renta" :cargando="enviando" :deshabilitado="!!falta">Anotar renta</BotonBase>
    </template>
  </VentanaModal>
</template>
