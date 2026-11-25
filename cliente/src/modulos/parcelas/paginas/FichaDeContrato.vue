<script setup lang="ts">
import { Ban, CalendarX2, Pencil, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AvisosDelContrato from '../componentes/contratos/AvisosDelContrato.vue';
import EtiquetasDeContrato from '../componentes/contratos/EtiquetasDeContrato.vue';
import ParcelasDelContrato from '../componentes/contratos/ParcelasDelContrato.vue';
import VentanaDeCierreDeContrato from '../componentes/contratos/VentanaDeCierreDeContrato.vue';
import { nombreDeContrato } from '../composables/contratos/detalles-de-contrato';
import { detallesDeLaFichaDeContrato } from '../composables/contratos/detalles-de-la-ficha-de-contrato';
import { resumenDeAnulacion, resumenDeTerminacion } from '../composables/contratos/mensajes-de-contrato';
import { usarFichaDeContrato } from '../composables/contratos/usar-ficha-de-contrato';
import { usarAjustesDeSuperficie } from '../composables/superficie/usar-ajustes-de-superficie';
import { VENTANAS_PARCELAS } from '../textos';

const props = defineProps<{ contratoId: string }>();

const ficha = usarFichaDeContrato(props.contratoId);
const { registro, cargando, terminacion, anulacion } = ficha;
const { mostrar } = usarAjustesDeSuperficie();
const volver = { texto: `Volver a ${VENTANAS_PARCELAS.contratos.titulo}`, ruta: { name: 'parcelas.contratos' } };
</script>

<template>
  <div v-if="registro" class="space-y-4">
    <EncabezadoPagina :titulo="`${nombreDeContrato(registro)} · ${registro.contraparte}`" :volver="volver">
      <EtiquetasDeContrato :contrato="registro" />
      <template v-if="registro.estado === 'vigente'">
        <BotonBase v-permiso="'parcelas.contratos.editar'" variante="secundario" :icono="Pencil" @click="ficha.editar">
          Editar
        </BotonBase>
        <BotonBase
          v-permiso="'parcelas.contratos.terminar'"
          variante="secundario"
          :icono="CalendarX2"
          @click="terminacion.abrir"
        >
          Terminar
        </BotonBase>
        <BotonBase v-permiso="'parcelas.contratos.anular'" variante="fantasma" :icono="Ban" @click="anulacion.abrir">
          Anular
        </BotonBase>
        <BotonBase
          v-permiso="'parcelas.contratos.eliminar'"
          variante="fantasma"
          :icono="Trash2"
          @click="ficha.eliminar"
        >
          Eliminar
        </BotonBase>
      </template>
    </EncabezadoPagina>

    <AvisosDelContrato :avisos="registro.estado === 'vigente' ? registro.avisos : []" :notas="registro.notas" />
    <DatosDelRegistro :detalles="detallesDeLaFichaDeContrato(registro)" />
    <ParcelasDelContrato
      :parcelas="registro.parcelas"
      :mostrar="mostrar"
      :puede-ver-parcelas="ficha.puedeVerParcelas"
    />

    <VentanaDeCierreDeContrato
      v-model="terminacion.cierre.value"
      titulo="Terminar contrato"
      :resumen="resumenDeTerminacion(registro)"
      texto-del-boton="Terminar contrato"
      con-fecha
      :errores="terminacion.errores.value"
      :enviando="terminacion.enviando.value"
      @cerrar="terminacion.cierre.value.abierta = false"
      @confirmar="terminacion.confirmar"
    />
    <VentanaDeCierreDeContrato
      v-model="anulacion.cierre.value"
      titulo="Anular contrato"
      :resumen="resumenDeAnulacion(registro)"
      texto-del-boton="Anular contrato"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      @cerrar="anulacion.cierre.value.abierta = false"
      @confirmar="anulacion.confirmar"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
</template>
