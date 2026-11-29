<script setup lang="ts">
import { FileCheck2 } from 'lucide-vue-next';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { usarChequesAnulados } from '../composables/cheques-anulados/usar-cheques-anulados';
import ListaDeChequesAnulados from '../componentes/cheques-anulados/ListaDeChequesAnulados.vue';
import PestanasDeLaBandeja from '../componentes/cheques-anulados/PestanasDeLaBandeja.vue';
import VentanaDeDescartarDeuda from '../componentes/cheques-anulados/VentanaDeDescartarDeuda.vue';
import VentanaDeReconocerDeuda from '../componentes/cheques-anulados/VentanaDeReconocerDeuda.vue';
import VentanaDeMotivo from '../componentes/VentanaDeMotivo.vue';
import { VENTANAS_DE_CHEQUES_ANULADOS } from '../textos-de-cheques-de-apertura';
import { nombreDelCheque } from '../composables/cheques-anulados/edicion-de-decision';
import type { DecisionDeCheque } from '../servicios/tipos-de-cheques-anulados';

const ventana = VENTANAS_DE_CHEQUES_ANULADOS;
const { pestana, datos, cargando, proveedores, reconocer, descartar, deshacer } = usarChequesAnulados();

const pedirDeshacer = (decision: DecisionDeCheque): void =>
  deshacer.abrir(
    decision.cheque.movimientoId,
    decision.decision === 'reconocida'
      ? `La cuenta por pagar creada para el ${nombreDelCheque(decision.cheque).toLowerCase()} se anulará (solo es posible si no tiene pagos ni notas) y el cheque volverá a pendientes.`
      : `El ${nombreDelCheque(decision.cheque).toLowerCase()} volverá a pendientes; si se había ligado un pago de Bancos, se desliga.`,
  );
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />
    <PestanasDeLaBandeja v-model="pestana" />

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="pestana === 'pendientes' && !datos.pendientes.length"
      :icono="FileCheck2"
      titulo="No hay cheques anulados por decidir"
      descripcion="Aquí aparecen los cheques de la carga inicial que se anulan en Bancos. Cada uno pide decidir si la deuda sigue en pie."
    />
    <EstadoVacio
      v-else-if="pestana === 'decididos' && !datos.decididas.length"
      :icono="FileCheck2"
      titulo="Todavía no se ha decidido ninguno"
      descripcion="Las decisiones que tome en «Pendientes» se verán aquí, y podrá deshacerlas si se equivocó."
    />
    <ListaDeChequesAnulados
      v-else
      :datos="datos"
      :pestana="pestana"
      @reconocer="reconocer.abrir"
      @descartar="descartar.abrir"
      @deshacer="pedirDeshacer"
    />

    <VentanaDeReconocerDeuda
      v-model="reconocer.edicion.value"
      :proveedores="proveedores.opciones.value"
      :resumen="reconocer.resumen.value"
      :errores="reconocer.errores.value"
      :enviando="reconocer.enviando.value"
      @cerrar="reconocer.cerrar"
      @guardar="reconocer.confirmar"
    />
    <VentanaDeDescartarDeuda
      v-model="descartar.edicion.value"
      :proveedores="proveedores.opciones.value"
      :pagos="descartar.sustitutos.opciones.value"
      :cargando-pagos="descartar.sustitutos.cargando.value"
      :monto-distinto="descartar.hayMontoDistinto.value"
      :resumen="descartar.resumen.value"
      :errores="descartar.errores.value"
      :enviando="descartar.enviando.value"
      @cerrar="descartar.cerrar"
      @guardar="descartar.confirmar"
    />
    <VentanaDeMotivo
      v-model="deshacer.edicion.value"
      titulo="Deshacer la decisión"
      texto-del-boton="Deshacer la decisión"
      :errores="deshacer.errores.value"
      :enviando="deshacer.enviando.value"
      @cerrar="deshacer.cerrar"
      @guardar="deshacer.confirmar"
    />
  </div>
</template>
