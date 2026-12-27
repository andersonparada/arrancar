import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiRecepciones, type LineaPorRecibir } from '../../servicios/recepciones.api';
import type { OpcionesDeLaLinea } from '../../servicios/restos.api';
import { fechaDeHoy } from '../compartido/fechas';
import { entradasPorDevolver } from './destinos-de-la-nota';
import {
  datosDeDevolucion,
  devolucionNueva,
  erroresDeDevolucion,
  resumenDeDevolucion,
  type EdicionDeDevolucion,
  type EntradaDevolvible,
} from './edicion-de-nota';
import { usarEnvioDeNota } from './usar-envio-de-nota';

const cerrada = (): EdicionDeDevolucion => ({
  abierta: false,
  nota: '',
  lineaId: '',
  fecha: '',
  observaciones: '',
  pendiente: '0',
  montoDeLaNota: '',
  filas: [],
});

/** Trae lo que se puede devolver por la nota; si no hay nada, lo dice y devuelve `null`. */
function usarEntradasPorDevolver() {
  const avisos = usarAvisos();
  const preparando = ref(false);

  async function traer(nota: LineaPorRecibir, opciones: OpcionesDeLaLinea): Promise<EntradaDevolvible[] | null> {
    preparando.value = true;
    try {
      const entradas = await entradasPorDevolver(nota, opciones);
      if (entradas.length) return entradas;
      avisos.error('No queda mercadería de esta factura que devolver.');
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar las entradas de la factura.');
    } finally {
      preparando.value = false;
    }
    return null;
  }

  return { preparando, traer };
}

/** La ventana de devolución: deja escribir cuánto de cada entrada de la factura de la nota vuelve al proveedor. */
export function usarDevolucion(alTerminar: () => Promise<void>) {
  const edicion = ref<EdicionDeDevolucion>(cerrada());
  const { enviando, errores, guardar } = usarEnvioDeNota(edicion, alTerminar);
  const { preparando, traer } = usarEntradasPorDevolver();

  async function abrir(nota: LineaPorRecibir, opciones: OpcionesDeLaLinea): Promise<void> {
    const entradas = await traer(nota, opciones);
    if (!entradas) return;
    errores.value = {};
    edicion.value = devolucionNueva(nota, entradas, fechaDeHoy());
  }

  const enviar = () =>
    guardar({
      revisar: () => erroresDeDevolucion(edicion.value),
      pregunta: {
        titulo: 'Devolver al proveedor',
        mensaje: resumenDeDevolucion(edicion.value),
        textoConfirmar: 'Devolver',
      },
      mandar: () => apiRecepciones.devolver(datosDeDevolucion(edicion.value)),
      exito: (documento) => `Devolución n.º ${documento.numero} registrada.`,
    });

  return { edicion, enviando, errores, preparando, abrir, guardar: enviar };
}
