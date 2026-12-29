<script setup lang="ts">
import { computed } from 'vue';
import { Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { Captura } from '../../composables/presupuestos/captura';
import { TITULOS_DE_MEDIDA } from '../../composables/presupuestos/medidas';
import type { Rubro } from '../../servicios/rubros.api';
import CamposDeCuanto from './CamposDeCuanto.vue';

const props = defineProps<{
  rubros: Rubro[];
  veRubros: boolean;
  meses: string[];
  errores: Record<string, string>;
  enviando: boolean;
  cambiando: boolean;
}>();
const emit = defineEmits<{ guardar: []; cancelar: []; nuevoRubro: [] }>();
const captura = defineModel<Captura>({ required: true });

const opcionesDeRubro = computed(() =>
  props.rubros
    .filter((rubro) => rubro.activo || rubro.id === captura.value.rubroId)
    .map((rubro) => ({ valor: rubro.id as string | null, texto: rubro.nombre, grupo: TITULOS_DE_MEDIDA[rubro.mide] }))
    .sort((a, b) => a.grupo.localeCompare(b.grupo, 'es') || a.texto.localeCompare(b.texto, 'es')),
);
const PLAZOS = Array.from({ length: 13 }, (_, n) => ({
  valor: n,
  texto: n === 0 ? 'Ese mismo mes' : n === 1 ? 'Un mes después' : `${n} meses después`,
}));
</script>

<template>
  <TarjetaBase>
    <p v-if="!veRubros" class="text-sm">
      Para anotar aquí necesita también el permiso «Ver rubros de presupuesto». Pídalo a quien administra la cuenta.
    </p>
    <form v-else class="space-y-4" aria-label="Agregar al presupuesto" @submit.prevent="emit('guardar')">
      <h2 class="font-semibold">{{ cambiando ? 'Cambiar lo anotado' : '¿Qué va a comprar, pagar o recibir?' }}</h2>
      <div class="flex flex-col gap-2 sm:flex-row sm:items-start">
        <CampoSelector
          v-model="captura.rubroId"
          class="min-w-0 flex-1"
          etiqueta="Rubro"
          requerido
          texto-vacio="Elija un rubro"
          :opciones="opcionesDeRubro"
          :error="errores.rubroId"
          :ayuda="rubros.length ? undefined : 'Todavía no hay rubros: cree el primero, por ejemplo «Luz».'"
        />
        <span v-permiso="'presupuestos.rubros.crear'" class="sm:mt-6.5">
          <BotonBase variante="secundario" :icono="Plus" @click="emit('nuevoRubro')">Nuevo rubro</BotonBase>
        </span>
      </div>
      <CamposDeCuanto v-model="captura" :meses="meses" :errores="errores" />
      <CampoTexto v-model="captura.descripcion" etiqueta="Detalle (opcional)" :longitud-maxima="120" />
      <DetallePlegable :abrir="captura.mesesParaPagar > 0">
        <summary class="cursor-pointer text-sm font-medium">Más opciones</summary>
        <CampoSelector v-model="captura.mesesParaPagar" class="mt-3" etiqueta="¿Cuándo se paga?" :opciones="PLAZOS" />
      </DetallePlegable>
      <div class="flex flex-wrap justify-end gap-2">
        <BotonBase v-if="cambiando" variante="secundario" @click="emit('cancelar')">Cancelar</BotonBase>
        <BotonBase tipo="submit" :cargando="enviando">{{ cambiando ? 'Guardar cambio' : 'Agregar' }}</BotonBase>
      </div>
    </form>
  </TarjetaBase>
</template>
