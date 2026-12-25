<script setup lang="ts">
import { computed, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { AYUDA_DEL_CUSTODIO, accionesDeEntrega, estadoDeLaEntrega } from '../../composables/pagos/anticipos-del-retiro';
import type {
  PantallaDeAnticiposDelRetiro,
  RetiroDeLosAnticipos,
} from '../../composables/pagos/usar-anticipos-del-retiro';
import type { ConstanciaDeEntrega } from '../../servicios/pagos.tipos';
import ElegirConstancia from '../descuentos/ElegirConstancia.vue';
import VentanaDeDeshacerEntrega from './VentanaDeDeshacerEntrega.vue';

/** Los anticipos que se entregan con el efectivo del retiro: asignarlos, quitarlos y entregarlos con firma o huella. */
const props = defineProps<{ pantalla: PantallaDeAnticiposDelRetiro; retiro: RetiroDeLosAnticipos }>();
const { anticipos, opciones, quien, elegido, enviando, deshacer } = props.pantalla;

const filas = computed(() =>
  anticipos.value.map((anticipo) => ({ anticipo, acciones: accionesDeEntrega(anticipo, props.retiro, quien) })),
);
const puedeAsignar = computed(() => quien.asignar && props.retiro.estado === 'abierto');
const faltaElCustodio = computed(
  () =>
    props.retiro.custodioUsuarioId !== quien.usuarioId &&
    props.retiro.estado === 'abierto' &&
    anticipos.value.some((anticipo) => anticipo.entregadoEn === null),
);

const entregando = ref<string | null>(null);
const elAnticipo = () => anticipos.value.find(({ descuentoId }) => descuentoId === entregando.value);
const constancia = ref<ConstanciaDeEntrega | ''>('');
const sinElegir = ref(false);
function empezar(descuentoId: string): void {
  entregando.value = descuentoId;
  constancia.value = '';
  sinElegir.value = false;
}
async function confirmar(): Promise<void> {
  sinElegir.value = !constancia.value;
  const anticipo = elAnticipo();
  if (!constancia.value || !anticipo) return;
  if (await props.pantalla.entregar(anticipo, constancia.value)) entregando.value = null;
}
</script>

<template>
  <section v-if="filas.length || puedeAsignar" class="space-y-2" aria-labelledby="anticipos-del-retiro">
    <h2 id="anticipos-del-retiro" class="font-semibold">Anticipos con el efectivo de este retiro</h2>
    <p v-if="faltaElCustodio" class="text-sm text-tierra-600 dark:text-tierra-300">
      Solo el custodio ({{ retiro.custodio }}) marca la entrega.
    </p>
    <p v-if="retiro.custodioUsuarioId === quien.usuarioId" class="text-sm text-tierra-600 dark:text-tierra-300">
      {{ AYUDA_DEL_CUSTODIO }}
    </p>
    <TarjetaBase v-if="puedeAsignar" class="space-y-2">
      <p v-if="!opciones.length" class="text-sm text-tierra-600 dark:text-tierra-300">
        No hay anticipos por pagar. Regístrelos en Descuentos con «Registrar para que otra persona lo pague».
      </p>
      <form v-else class="flex flex-wrap items-end gap-2" @submit.prevent="pantalla.asignar">
        <CampoSelector
          v-model="elegido"
          class="min-w-0 grow"
          etiqueta="Anticipo por pagar"
          :opciones="opciones"
          texto-vacio="Elija el anticipo"
        />
        <BotonBase tipo="submit" variante="secundario" :cargando="enviando">Asignar al retiro</BotonBase>
      </form>
    </TarjetaBase>
    <ul v-if="filas.length" class="grid gap-3 md:grid-cols-2">
      <li v-for="{ anticipo, acciones } in filas" :key="anticipo.descuentoId">
        <TarjetaBase class="flex h-full flex-col gap-2 text-sm">
          <p class="flex justify-between gap-2 font-semibold">
            <span class="min-w-0 wrap-break-word">{{ anticipo.trabajador }}</span>
            <span v-if="anticipo.monto !== null">{{ formatearMonto(anticipo.monto) }}</span>
          </p>
          <p class="text-xs text-tierra-600 dark:text-tierra-300">{{ estadoDeLaEntrega(anticipo) }}</p>
          <form v-if="entregando === anticipo.descuentoId" class="space-y-2" @submit.prevent="confirmar">
            <ElegirConstancia
              v-model="constancia"
              etiqueta="Al recibir el efectivo, la persona"
              :error="sinElegir ? 'Indique si firmó o puso su huella.' : undefined"
            />
            <div class="flex justify-end gap-2">
              <BotonBase variante="secundario" pequeno @click="entregando = null">Cancelar</BotonBase>
              <BotonBase tipo="submit" pequeno :cargando="enviando">Confirmar entrega</BotonBase>
            </div>
          </form>
          <div v-else class="mt-auto flex flex-wrap justify-end gap-2">
            <BotonBase v-if="acciones.quitar" variante="fantasma" pequeno @click="pantalla.quitar(anticipo)">
              Quitar
            </BotonBase>
            <BotonBase v-if="acciones.entregar" pequeno @click="empezar(anticipo.descuentoId)">Entregar</BotonBase>
            <BotonBase
              v-if="acciones.deshacer"
              variante="fantasma"
              pequeno
              @click="
                deshacer.abrir({ clave: anticipo.descuentoId, nombre: anticipo.trabajador, monto: anticipo.monto })
              "
            >
              Deshacer entrega
            </BotonBase>
          </div>
        </TarjetaBase>
      </li>
    </ul>
    <VentanaDeDeshacerEntrega
      v-model="deshacer.edicion.value"
      :errores="deshacer.errores.value"
      :enviando="deshacer.enviando.value"
      @cerrar="deshacer.cerrar"
      @guardar="deshacer.guardar"
    />
  </section>
</template>
