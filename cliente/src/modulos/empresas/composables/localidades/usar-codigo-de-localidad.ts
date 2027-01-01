import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import {
  avisoDeCodigoCambiado,
  codigoNumerado,
  guardarConCodigoLibre,
} from '@/modulos/core/utilidades/codigo-propuesto';
import { apiLocalidades, type DatosLocalidad, type Localidad } from '../../servicios/localidades.api';

const PREFIJO = 'L-';

/**
 * El código que se propone a una localidad nueva (`L-01`, `L-02`…) y la forma de crearla sin que quede repetido: si
 * alguien tomó el propuesto antes de guardar, se usa el siguiente y se avisa.
 */
export function usarCodigoDeLocalidad() {
  let usados: string[] = [];
  let propuesto = '';

  /** Sin poder leer la lista se propone el primero: al guardar se corrige solo. */
  async function proponer(): Promise<string> {
    usados = (await apiLocalidades.listar().catch(() => [])).map(({ codigo }) => codigo);
    return (propuesto = codigoNumerado(PREFIJO, usados));
  }

  async function crear(datos: DatosLocalidad): Promise<Localidad> {
    const pedido = {
      escrito: datos.codigo,
      propuesto,
      proponer: (rechazados: readonly string[]) => codigoNumerado(PREFIJO, [...usados, ...rechazados]),
    };
    const creada = await guardarConCodigoLibre(pedido, (codigo) => apiLocalidades.crear({ ...datos, codigo }));
    const aviso = avisoDeCodigoCambiado(datos.codigo, creada.codigo);
    if (aviso) usarAvisos().info(aviso);
    return creada;
  }

  return { proponer, crear };
}
