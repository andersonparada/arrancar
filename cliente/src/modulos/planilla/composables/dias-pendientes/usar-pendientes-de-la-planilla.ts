import { computed, type ComputedRef } from 'vue';
import type { PorAtender } from '../../servicios/dias-de-cuadrilla.tipos';
import { usarVentanaDePrecio } from '../labores/usar-ventana-de-precio';
import { delPeriodo, enOrden } from './textos-de-pendientes';
import { separarRecargos } from './recargo-en-grupo';
import { usarAtencion } from './usar-atencion';
import { OTRA_PERSONA_APRUEBA, QUIEN_LO_RESUELVE, usarPermisosDeAtencion } from './usar-permisos-de-atencion';
import { usarPendientes } from './usar-pendientes';
import { usarRecargoEnGrupo } from './usar-recargo-en-grupo';

interface PlanillaDeLosPendientes {
  desde: string;
  hasta: string;
  calculada?: boolean;
}

/** Los grupos de recargo aparte de lo que se atiende una por una, con lo que conviene decir según quién mira. */
function usarListas(porAtender: ComputedRef<PorAtender[]>, quienAtiendeNoAprueba: () => boolean) {
  const { atiende, aprueba } = usarPermisosDeAtencion();
  const separados = computed(() => separarRecargos(porAtender.value));
  return {
    atiende,
    grupos: computed(() => separados.value.grupos),
    sueltos: computed(() => separados.value.sueltos),
    quienLoResuelve: computed(() => (!atiende && porAtender.value.length ? QUIEN_LO_RESUELVE : null)),
    advertencia: computed(() => (atiende && aprueba && quienAtiendeNoAprueba() ? OTRA_PERSONA_APRUEBA : null)),
  };
}

/** Los pendientes del período de una planilla, con sus ventanas; `alCambiar` vuelve a traer la planilla. */
export function usarPendientesDeLaPlanilla(planilla: () => PlanillaDeLosPendientes, alCambiar: () => unknown) {
  const pendientes = usarPendientes();
  const recargar = async () => {
    await pendientes.cargar();
    await alCambiar();
  };
  const delMio = computed(() => delPeriodo(pendientes.datos.value, planilla()));
  const porAtender = computed(() => enOrden(delMio.value.porAtender));

  return {
    precios: computed(() => pendientes.textosDePrecios.value(delMio.value.precios)),
    porAtender,
    ...usarListas(porAtender, () => pendientes.datos.value.quienAtiendeNoAprueba === true),
    atencion: usarAtencion(recargar),
    recargo: usarRecargoEnGrupo(() => planilla().calculada === true, recargar),
    precio: usarVentanaDePrecio(recargar),
  };
}
