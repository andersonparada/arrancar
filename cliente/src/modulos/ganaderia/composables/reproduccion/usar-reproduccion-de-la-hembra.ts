import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import {
  apiReproduccion,
  type Diagnostico,
  type Parto,
  type ReproduccionDeLaHembra,
  type Servicio,
} from '../../servicios/reproduccion.api';
import { anulacionCerrada, anulacionDe, datosDeAnulacion } from './edicion-de-anulacion';
import { NOMBRES_DE_TIPO_DE_SERVICIO } from './textos-de-reproduccion';
import { usarAnulacion } from '../salidas/usar-anulacion';
import { apiCamadas, type DesteteDeCamada } from '../../servicios/camadas.api';
import { usarVentanaDeEvento } from './usar-ventana-de-evento';
import { usarVentanasDeReproduccion } from './usar-ventanas-de-reproduccion';

type Recargar = () => Promise<void>;

const confirmarEliminacion = (mensaje: string): Promise<boolean> =>
  usarAvisos().confirmar({
    titulo: 'Eliminar registro',
    mensaje: `${mensaje} Es para uno anotado por error: desaparece de la historia de la hembra.`,
    textoConfirmar: 'Eliminar',
    peligroso: true,
  });

/** Eliminar un servicio o un diagnóstico anotado por error, después de decir cuál es. */
function usarEliminacionDeEventos(recargar: Recargar) {
  const { enviar } = usarFormulario();

  async function eliminar(mensaje: string, accion: () => Promise<unknown>, exito: string): Promise<void> {
    if (!(await confirmarEliminacion(mensaje)) || !(await enviar(accion))) return;
    usarAvisos().exito(exito);
    await recargar();
  }

  return {
    eliminarServicio: (servicio: Servicio) =>
      eliminar(
        `¿Eliminar el servicio del ${formatearFecha(servicio.fecha)} (${NOMBRES_DE_TIPO_DE_SERVICIO[servicio.tipo]})?`,
        () => apiReproduccion.eliminarServicio(servicio.id),
        'Servicio eliminado.',
      ),
    eliminarDiagnostico: (diagnostico: Diagnostico) =>
      eliminar(
        `¿Eliminar el diagnóstico del ${formatearFecha(diagnostico.fecha)}?`,
        () => apiReproduccion.eliminarDiagnostico(diagnostico.id),
        'Diagnóstico eliminado.',
      ),
  };
}

/** Anular un parto pide el motivo y avisa que sus crías se eliminan (el servidor lo impide si ya tienen historia). */
function usarAnulacionDeParto(recargar: Recargar, esCamada: boolean) {
  const avisos = usarAvisos();
  return usarVentanaDeEvento({
    cerrada: anulacionCerrada,
    preparar: (edicion) => datosDeAnulacion(edicion),
    enviar: (datos) => apiReproduccion.anularParto(datos.partoId, datos.motivo),
    alGuardar: async () => {
      avisos.exito(
        esCamada
          ? 'Parto anulado: sus lechones salieron del lote.'
          : 'Parto anulado: sus crías se eliminaron y la lactancia volvió a como estaba.',
      );
      await recargar();
    },
  });
}

/** Anular un destete de camada devuelve los lechones al lote de donde salieron. */
const usarAnulacionDeDestete = (recargar: Recargar) =>
  usarAnulacion<DesteteDeCamada>({
    anular: (destete, motivo) => apiCamadas.anularDestete(destete.id, motivo),
    exito: () => 'Destete anulado: los lechones volvieron a como estaban.',
    despues: recargar,
  });

/**
 * La pestaña Reproducción de la ficha de una hembra: su estado, sus indicadores y su historia, con registrar servicios,
 * palpaciones, partos y secado, y eliminar o anular lo anotado por error.
 */
export function usarReproduccionDeLaHembra(animalId: string, esCerda = false, alCambiar: () => unknown = () => {}) {
  const sesion = usarSesion();
  const { datos, cargando, cargar } = usarCarga<ReproduccionDeLaHembra | null>(
    () => (sesion.puede('ganaderia.reproduccion.ver') ? apiReproduccion.deLaHembra(animalId) : Promise.resolve(null)),
    null,
    'No se pudo cargar la reproducción de la hembra.',
  );

  // La ficha también se refresca: registrar puede cambiar la categoría de la madre.
  const recargar = async () => {
    await cargar();
    await alCambiar();
  };
  const anulacion = usarAnulacionDeParto(recargar, esCerda);

  return {
    reproduccion: datos,
    cargando,
    ventanas: usarVentanasDeReproduccion(recargar),
    anulacion,
    anularParto: (parto: Parto) => anulacion.abrir(anulacionDe(parto)),
    anulacionDeDestete: usarAnulacionDeDestete(recargar),
    ...usarEliminacionDeEventos(recargar),
  };
}
