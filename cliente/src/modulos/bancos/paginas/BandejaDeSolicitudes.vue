<script setup lang="ts">
import { Inbox } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import VentanaDeMotivo from '../componentes/VentanaDeMotivo.vue';
import PestanasDeSolicitudes from '../componentes/solicitudes/PestanasDeSolicitudes.vue';
import TarjetaDeSolicitud from '../componentes/solicitudes/TarjetaDeSolicitud.vue';
import VentanaDeFichaDeSolicitud from '../componentes/solicitudes/VentanaDeFichaDeSolicitud.vue';
import VentanaDeReferencia from '../componentes/solicitudes/VentanaDeReferencia.vue';
import { VACIO_POR_PESTANA } from '../composables/solicitudes/pestanas-de-solicitudes';
import { usarBandejaDeSolicitudes } from '../composables/solicitudes/usar-bandeja-de-solicitudes';
import { TEXTOS_DE_APROBACIONES } from '../textos-de-aprobaciones';
import { VENTANAS_BANCOS } from '../textos';

const ventana = VENTANAS_BANCOS.solicitudes;
const { pestana, pagina, paginas, datos, solicitudes, cargando, ficha, resoluciones, pedirReferencia } =
  usarBandejaDeSolicitudes();
const { aprobar, rechazo, cancelacion, referencia } = resoluciones;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />

    <p class="mb-3 text-sm text-tierra-600 dark:text-tierra-300">
      {{ TEXTOS_DE_APROBACIONES.ayuda }} {{ TEXTOS_DE_APROBACIONES.noSustituyeFirmas }}
    </p>
    <details class="mb-3 text-sm text-tierra-600 dark:text-tierra-300">
      <summary
        class="cursor-pointer font-medium focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
      >
        Cómo funcionan las aprobaciones
      </summary>
      <ul class="mt-2 list-disc space-y-1 pl-5">
        <li>{{ TEXTOS_DE_APROBACIONES.dosAprobadores }}</li>
        <li>{{ TEXTOS_DE_APROBACIONES.sinAnticipos }}</li>
        <li>{{ TEXTOS_DE_APROBACIONES.sinReferencia }}</li>
      </ul>
    </details>
    <ul
      v-if="datos.avisos.length"
      class="mb-4 space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200"
      role="status"
      aria-label="Avisos de la bandeja"
    >
      <li v-for="aviso in datos.avisos" :key="aviso.mensaje">{{ aviso.mensaje }}</li>
    </ul>

    <PestanasDeSolicitudes v-model="pestana" />

    <div id="panel-de-solicitudes" role="tabpanel">
      <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
      <EstadoVacio
        v-else-if="!solicitudes.length"
        :icono="Inbox"
        :titulo="VACIO_POR_PESTANA[pestana].titulo"
        :descripcion="VACIO_POR_PESTANA[pestana].descripcion"
      />
      <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <li
          v-for="registro in solicitudes"
          :key="registro.id"
          :class="registro.estado === 'solicitada' ? '' : 'opacity-80'"
        >
          <TarjetaDeSolicitud
            :registro="registro"
            @ver="ficha = registro"
            @aprobar="aprobar(registro)"
            @rechazar="rechazo.abrir(registro)"
            @cancelar="cancelacion.abrir(registro)"
            @referencia="pedirReferencia(registro)"
          />
        </li>
      </ul>
      <nav v-if="paginas > 1" class="mt-4 flex items-center justify-between gap-3" aria-label="Páginas de solicitudes">
        <BotonBase variante="secundario" pequeno :disabled="pagina <= 1" @click="pagina--">Anterior</BotonBase>
        <span class="text-sm text-tierra-600 dark:text-tierra-300">Página {{ pagina }} de {{ paginas }}</span>
        <BotonBase variante="secundario" pequeno :disabled="pagina >= paginas" @click="pagina++">Siguiente</BotonBase>
      </nav>
    </div>

    <VentanaDeFichaDeSolicitud :solicitud="ficha" @cerrar="ficha = null" />
    <VentanaDeMotivo
      v-model:motivo="rechazo.motivo"
      :abierta="!!rechazo.registro"
      titulo="Rechazar solicitud"
      accion="Rechazar"
      texto="La solicitud queda rechazada y no se registra el pago. Quien la pidió verá el motivo y, si todavía lo necesita, tendrá que pedir otra."
      :errores="rechazo.errores"
      :enviando="rechazo.enviando"
      @cerrar="rechazo.cerrar"
      @confirmar="rechazo.confirmar"
    />
    <VentanaDeMotivo
      v-model:motivo="cancelacion.motivo"
      :abierta="!!cancelacion.registro"
      titulo="Cancelar solicitud"
      accion="Cancelar solicitud"
      texto="Se retira su solicitud y no se registra el pago. Una solicitud no se edita: si hay que cambiar algo, pida otra."
      :errores="cancelacion.errores"
      :enviando="cancelacion.enviando"
      @cerrar="cancelacion.cerrar"
      @confirmar="cancelacion.confirmar"
    />
    <VentanaDeReferencia
      v-model:referencia="referencia.motivo"
      :abierta="!!referencia.registro"
      :errores="referencia.errores"
      :enviando="referencia.enviando"
      @cerrar="referencia.cerrar"
      @confirmar="referencia.confirmar"
    />
  </div>
</template>
