import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiRecepciones, type LineaPorRecibir } from '../../servicios/recepciones.api';
import type { OpcionesDeLaLinea } from '../../servicios/restos.api';
import { fechaDeHoy } from '../compartido/fechas';
import { mercaderiaPorRebajar } from './destinos-de-la-nota';
import {
  datosDeRebaja,
  erroresDeRebaja,
  rebajaNueva,
  resumenDeRebaja,
  type DestinosDeRebaja,
  type EdicionDeRebaja,
} from './edicion-de-rebaja';
import { usarEnvioDeNota } from './usar-envio-de-nota';

const cerrada = (): EdicionDeRebaja => ({
  ...rebajaNueva({ pendiente: '0' } as LineaPorRecibir, '', { origenes: [] }),
  abierta: false,
});

/** Abre la ventana con lo que la nota puede rebajar: mercadería (recibida o del saldo inicial) o un flete. */
function usarApertura(alAbrir: (nota: LineaPorRecibir, destinos: DestinosDeRebaja) => void) {
  const avisos = usarAvisos();

  async function abrir(nota: LineaPorRecibir, opciones: OpcionesDeLaLinea): Promise<void> {
    try {
      const destinos = await mercaderiaPorRebajar(nota, opciones);
      if (destinos.origenes.length) return alAbrir(nota, destinos);
      avisos.error('No queda mercadería de esta factura que rebajar.');
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo cargar el saldo inicial.');
    }
  }

  const abrirFlete = (nota: LineaPorRecibir, { fletes }: OpcionesDeLaLinea) =>
    alAbrir(nota, { origenes: ['costo_adicional'], fletes });

  return { abrir, abrirFlete };
}

/** La ventana de rebaja de costo: una nota de crédito sin devolución física baja el costo. */
export function usarRebaja(alTerminar: () => Promise<void>) {
  const edicion = ref<EdicionDeRebaja>(cerrada());
  const { enviando, errores, guardar } = usarEnvioDeNota(edicion, alTerminar);
  const apertura = usarApertura((nota, destinos) => {
    errores.value = {};
    edicion.value = rebajaNueva(nota, fechaDeHoy(), destinos);
  });

  const enviar = () =>
    guardar({
      revisar: () => erroresDeRebaja(edicion.value),
      pregunta: { titulo: 'Rebajar el costo', mensaje: resumenDeRebaja(edicion.value), textoConfirmar: 'Rebajar' },
      mandar: () => apiRecepciones.rebajar(datosDeRebaja(edicion.value)),
      exito: (documento) => `Rebaja de costo n.º ${documento.numero} registrada.`,
    });

  return { edicion, enviando, errores, ...apertura, guardar: enviar };
}
