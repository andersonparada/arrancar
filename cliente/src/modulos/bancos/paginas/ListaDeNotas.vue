<script setup lang="ts">
import { Inbox } from 'lucide-vue-next';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import VentanaDeTercero from '../componentes/movimientos/VentanaDeTercero.vue';
import { usarAsignacionDeTercero } from '../composables/movimientos/usar-asignacion-de-tercero';
import VentanaDeMotivo from '../componentes/VentanaDeMotivo.vue';
import AccionesDeNotas from '../componentes/notas/AccionesDeNotas.vue';
import TarjetaDeNota from '../componentes/notas/TarjetaDeNota.vue';
import VentanaDeDesmarcar from '../componentes/notas/VentanaDeDesmarcar.vue';
import VentanaDeNota from '../componentes/notas/VentanaDeNota.vue';
import FiltrosDeMovimientos from '../componentes/movimientos/FiltrosDeMovimientos.vue';
import { usarReferenciasDeCuenta } from '../composables/cuentas-bancarias/referencias-de-cuenta';
import { usarBajasDeNota } from '../composables/notas/usar-bajas-de-nota';
import { usarFormularioDeNota } from '../composables/notas/usar-formulario-de-nota';
import { usarMarcasDeNota } from '../composables/notas/usar-marcas-de-nota';
import { usarListaDeNotas } from '../composables/notas/usar-lista-de-notas';
import { VENTANAS_BANCOS } from '../textos';

const ventana = VENTANAS_BANCOS.notas;
const { registros, cargando, filtros, cargar } = usarListaDeNotas();
const { campos: referencias, filtroDeCuenta: opcionesDeCuenta } = usarReferenciasDeCuenta();
const formulario = usarFormularioDeNota(cargar);
const { edicion, enviando, errores, opcionesDeConceptos, pideIntereses, sugerencia, nueva, editar, guardar } =
  formulario;
const { requerida, solicitar } = formulario;
const { anulacion, eliminacion, anular, textoDeAnulacion, ayudaDeFecha } = usarBajasDeNota(cargar);
const { marcar, desmarcado } = usarMarcasDeNota(cargar);
const asignacion = usarAsignacionDeTercero(cargar);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeNotas @credito="nueva('credito')" @debito="nueva('debito')" />
    </EncabezadoPagina>

    <FiltrosDeMovimientos v-model="filtros" :opciones-de-cuenta="opcionesDeCuenta" />

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio v-else-if="!registros.length" :icono="Inbox" titulo="Todavía no hay notas" />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id" :class="registro.revertidoEn ? 'opacity-60' : ''">
        <TarjetaDeNota
          :registro="registro"
          :con-asignar="asignacion.puede(registro)"
          @asignar="asignacion.abrir([registro])"
          @editar="editar(registro)"
          @anular="anular(registro)"
          @eliminar="eliminacion.abrir(registro)"
          @marcar="marcar(registro)"
          @desmarcar="desmarcado.abrir(registro)"
        />
      </li>
    </ul>

    <VentanaDeNota
      v-model="edicion"
      :referencias="referencias"
      :opciones-de-concepto="opcionesDeConceptos"
      :pide-intereses="pideIntereses"
      :sugerencia="sugerencia"
      :aprobacion="requerida"
      :errores="errores"
      :enviando="enviando"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
      @solicitar="solicitar"
    />
    <VentanaDeTercero
      v-model:elegidos="asignacion.elegidos.value"
      v-model:tercero-id="asignacion.terceroId.value"
      :candidatos="asignacion.candidatos.value"
      :errores="asignacion.errores.value"
      :enviando="asignacion.enviando.value"
      @cerrar="asignacion.cerrar"
      @confirmar="asignacion.confirmar"
    />
    <VentanaDeDesmarcar
      v-model:motivo="desmarcado.motivo"
      v-model:concepto-id="desmarcado.conceptoId"
      :abierta="!!desmarcado.registro"
      :modulo="desmarcado.registro?.marcadaParaModulo ?? 'cuentas-por-pagar'"
      :opciones="desmarcado.opciones"
      :errores="desmarcado.errores"
      :enviando="desmarcado.enviando"
      @cerrar="desmarcado.cerrar"
      @confirmar="desmarcado.confirmar"
    />
    <VentanaDeMotivo
      v-model:motivo="anulacion.motivo"
      v-model:fecha="anulacion.fecha"
      con-fecha
      :abierta="!!anulacion.registro"
      titulo="Anular nota"
      :texto="textoDeAnulacion()"
      :ayuda-de-fecha="ayudaDeFecha()"
      :errores="anulacion.errores"
      :enviando="anulacion.enviando"
      @cerrar="anulacion.cerrar"
      @confirmar="anulacion.confirmar"
    />
    <VentanaDeMotivo
      v-model:motivo="eliminacion.motivo"
      :abierta="!!eliminacion.registro"
      titulo="Eliminar nota"
      accion="Eliminar"
      :texto="`¿Eliminar la nota${eliminacion.registro?.referencia ? ` «${eliminacion.registro.referencia}»` : ''}? Se borra de verdad y queda en la auditoría.`"
      :errores="eliminacion.errores"
      :enviando="eliminacion.enviando"
      @cerrar="eliminacion.cerrar"
      @confirmar="eliminacion.confirmar"
    />
  </div>
</template>
