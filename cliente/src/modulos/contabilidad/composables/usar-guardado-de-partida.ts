import type { Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiPartidas, type Partida } from '../servicios/partidas.api';
import {
  datosDePartida,
  lineasConDatos,
  montoMalEscrito,
  textoDeCentavos,
  totalesDe,
  type PartidaEnFormulario,
} from './edicion-de-partida';

export type SalidaDelFormulario = 'borrador' | 'enviar' | 'contabilizar';

const MENSAJES: Record<SalidaDelFormulario, string> = {
  borrador: 'El borrador quedó guardado.',
  enviar: 'La partida quedó guardada y enviada a aprobar.',
  contabilizar: 'La partida quedó contabilizada.',
};

const TITULOS = { enviar: 'Enviar a aprobar', contabilizar: 'Contabilizar la partida' } as const;

/** El resumen que se muestra antes de enviar o contabilizar: cuántas líneas, cuánto y qué cambia. */
export function resumenDeSalida(formulario: PartidaEnFormulario, salida: 'enviar' | 'contabilizar'): string {
  const total = formatearMonto(textoDeCentavos(totalesDe(formulario.lineas).debe));
  const efecto =
    salida === 'contabilizar'
      ? 'Al contabilizarla recibe su número y ya no se puede editar: solo se anula o se reversa.'
      : 'Al enviarla ya no se puede editar y queda esperando a quien la apruebe.';
  return `${lineasConDatos(formulario)} líneas por ${total}. ${efecto}`;
}

/** Con un monto mal escrito no se guarda nada; enviar o contabilizar, además, se confirman. */
async function puedeSalir(
  avisos: ReturnType<typeof usarAvisos>,
  formulario: PartidaEnFormulario,
  salida: SalidaDelFormulario,
): Promise<boolean> {
  const malEscrito = montoMalEscrito(formulario.lineas);
  if (malEscrito) avisos.error(malEscrito);
  if (malEscrito || salida === 'borrador') return !malEscrito;
  const titulo = TITULOS[salida];
  return avisos.confirmar({ titulo, mensaje: resumenDeSalida(formulario, salida), textoConfirmar: titulo });
}

/**
 * Guarda el borrador (nuevo o existente) y, si se pidió, lo envía a aprobar o lo contabiliza. Si el segundo paso falla,
 * el borrador ya quedó guardado: se avisa el motivo y se abre su ficha para corregirlo.
 */
export function usarGuardadoDePartida(partidaId: string | null, formulario: Ref<PartidaEnFormulario>) {
  const router = useRouter();
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  async function guardarYSeguir(salida: SalidaDelFormulario): Promise<void> {
    let guardada: Partida | null = null;
    const datos = datosDePartida(formulario.value);
    const guardo = await enviar(async () => {
      guardada = partidaId ? await apiPartidas.actualizar(partidaId, datos) : await apiPartidas.crear(datos);
    });
    if (!guardo || !guardada) return;
    const { id } = guardada as Partida;
    const paso = () => (salida === 'enviar' ? apiPartidas.enviar(id) : apiPartidas.contabilizar(id));
    const seguir = salida === 'borrador' || (await enviar(paso));
    if (seguir) avisos.exito(MENSAJES[salida]);
    else avisos.info('El borrador quedó guardado. Corrija lo que indica el aviso y vuelva a intentarlo.');
    await router.push({ name: 'contabilidad.partidas.ficha', params: { partidaId: id } });
  }

  const guardar = async (salida: SalidaDelFormulario): Promise<void> => {
    if (await puedeSalir(avisos, formulario.value, salida)) await guardarYSeguir(salida);
  };

  return { enviando, errores, guardar };
}
