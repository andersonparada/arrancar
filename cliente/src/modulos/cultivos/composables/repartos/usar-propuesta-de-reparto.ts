import { ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiRepartos, type PropuestaDeReparto } from '../../servicios/repartos.api';
import { montosDeLaPropuesta, primerDiaDelMes, type EdicionDeReparto } from './edicion-de-reparto';

interface ConsultaDePropuesta {
  localidadId: string;
  mes: string;
  deCierre: boolean;
}

/** Lo que hay que saber para pedir la propuesta; `null` si todavía falta la localidad o el mes. */
function consultaDe(edicion: EdicionDeReparto): ConsultaDePropuesta | null {
  const mes = primerDiaDelMes(edicion.mes);
  if (!edicion.abierta || !edicion.localidadId || !mes) return null;
  return { localidadId: edicion.localidadId, mes, deCierre: edicion.deCierre };
}

/** Lo que, al cambiar, obliga a pedir otra propuesta. */
const llaveDe = (edicion: EdicionDeReparto) => [edicion.abierta, edicion.localidadId, edicion.mes, edicion.deCierre];

/** Pide la propuesta; si el servidor falla, avisa con su mensaje y devuelve `null`. */
async function pedirPropuesta(consulta: ConsultaDePropuesta): Promise<PropuestaDeReparto | null> {
  try {
    return await apiRepartos.proponer(consulta.localidadId, consulta.mes, consulta.deCierre);
  } catch (error) {
    usarAvisos().error(error instanceof Error ? error.message : 'No se pudo calcular el reparto.');
    return null;
  }
}

/**
 * Pide al servidor lo que se repartiría cada vez que cambia la localidad, el mes o el cierre, y llena los montos de los
 * ciclos con lo propuesto. Ignora las respuestas que llegan tarde.
 */
export function usarPropuestaDeReparto(edicion: Ref<EdicionDeReparto>) {
  const propuesta = ref<PropuestaDeReparto | null>(null);
  const calculando = ref(false);
  let vuelta = 0;

  async function calcular(): Promise<void> {
    const consulta = consultaDe(edicion.value);
    const mia = ++vuelta;
    propuesta.value = null;
    calculando.value = !!consulta;
    if (!consulta) return;
    const recibida = await pedirPropuesta(consulta);
    if (mia !== vuelta) return;
    calculando.value = false;
    propuesta.value = recibida;
    if (recibida) edicion.value.montos = montosDeLaPropuesta(recibida);
  }

  watch(() => llaveDe(edicion.value), calcular);
  return { propuesta, calculando };
}
