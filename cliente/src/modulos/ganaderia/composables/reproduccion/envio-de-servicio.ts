import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiReproduccion, type DatosDeServicio, type ServicioRegistrado } from '../../servicios/reproduccion.api';

export const CODIGO_DE_MISMO_CELO = 'mismo_celo';

export const MENSAJE_DE_MISMO_CELO = 'Es el mismo celo: no se anotó otro servicio.';

const confirmarOtroCelo = (mensaje: string) =>
  usarAvisos().confirmar({
    titulo: '¿Es otro celo?',
    mensaje,
    textoConfirmar: 'Sí, es otro celo',
    textoCancelar: 'No, es el mismo',
  });

/**
 * Registra el servicio. En una cerda con otro servicio a pocos días el servidor pregunta si es otro celo: si lo es, se
 * manda de nuevo confirmado; si no, devuelve `null` y no se guarda nada.
 */
export async function enviarServicio(datos: DatosDeServicio): Promise<ServicioRegistrado | null> {
  try {
    return await apiReproduccion.registrarServicio(datos);
  } catch (error) {
    if (!(error instanceof ErrorApi) || error.codigo !== CODIGO_DE_MISMO_CELO) throw error;
    if (!(await confirmarOtroCelo(error.message))) return null;
    return apiReproduccion.registrarServicio({ ...datos, otroCelo: true });
  }
}
