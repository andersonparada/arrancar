<script setup lang="ts">
import { FileSignature, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { nombreDeContrato, resumenDeContrato } from '../../composables/contratos/detalles-de-contrato';
import type { Contrato } from '../../servicios/contratos.api';
import EtiquetasDeContrato from './EtiquetasDeContrato.vue';

/**
 * La pestaña «Contratos» de la ficha de la parcela: los contratos que la cubren, los vigentes primero. Cada tarjeta
 * lleva a la ficha del contrato; registrar uno nuevo abre el formulario con esta parcela ya marcada.
 */
defineProps<{ contratos: Contrato[]; cargando: boolean }>();
const emit = defineEmits<{ nuevo: [] }>();
</script>

<template>
  <section class="space-y-3" aria-labelledby="contratos-de-la-parcela">
    <div class="flex items-center justify-between gap-2">
      <h2 id="contratos-de-la-parcela" class="text-lg font-semibold">Contratos de tenencia</h2>
      <BotonBase v-permiso="'parcelas.contratos.crear'" variante="secundario" :icono="Plus" @click="emit('nuevo')">
        Registrar contrato
      </BotonBase>
    </div>
    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!contratos.length"
      :icono="FileSignature"
      titulo="Esta parcela no tiene contratos"
      descripcion="Si la tiene arrendada, en usufructo, en comodato o en aparcería, o si la cede a otra persona, registre el contrato para llevar su vigencia, su renta y su inscripción."
    />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="contrato in contratos" :key="contrato.id">
        <TarjetaDeRegistro
          :titulo="nombreDeContrato(contrato)"
          :detalles="resumenDeContrato(contrato)"
          permiso="parcelas.contratos.ver"
          :destino="{ name: 'parcelas.contratos.ficha', params: { contratoId: contrato.id } }"
        >
          <template #destacado><EtiquetasDeContrato :contrato="contrato" /></template>
        </TarjetaDeRegistro>
      </li>
    </ul>
  </section>
</template>
