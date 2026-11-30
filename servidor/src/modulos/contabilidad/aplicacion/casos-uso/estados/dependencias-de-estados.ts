import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { marcoVigente } from '../../../dominio/marcos/marco-vigente.js';
import { rotuloDelMarco } from '../../../dominio/marcos/marco.js';
import type { EncabezadoDeEstadoDto } from '../../dto/estados.dto.js';
import type { ConsultasDeEstados } from '../../puertos/puertos-de-estados.js';
import type { ConfiguracionDeMarco, RepositorioDeMarcos } from '../../puertos/puertos-de-marcos.js';
import type { RepositorioInicios } from '../../puertos/repositorio-inicios.js';

/** Lo que usan los casos de uso de los estados financieros: todos leen, ninguno escribe. */
export interface DependenciasDeEstados {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasDeEstados;
  inicios: RepositorioInicios;
  marcos: RepositorioDeMarcos;
  configuracion: ConfiguracionDeMarco;
}

/**
 * Lo que llevan todos los estados en su encabezado: el marco que rige en el ejercicio, con su rótulo, y los firmantes
 * del inicio (nulos si la contabilidad aún no se inicia).
 */
export async function encabezadoDeEstado(
  dependencias: Pick<DependenciasDeEstados, 'inicios' | 'marcos' | 'configuracion'>,
  datos: { operador: Operador; ejercicio: number },
): Promise<EncabezadoDeEstadoDto> {
  const { operador, ejercicio } = datos;
  const [filas, porOmision, inicio] = await Promise.all([
    dependencias.marcos.listar(),
    dependencias.configuracion.marcoPorOmision(operador),
    dependencias.inicios.obtener(),
  ]);
  const vigente = marcoVigente({ filas, ejercicio, porOmision });
  const firmantes = inicio?.instantanea();
  return {
    ejercicio,
    ...vigente,
    rotulo: rotuloDelMarco(vigente, ejercicio),
    firmantes: {
      representante: firmantes?.firmaRepresentante ?? null,
      contador: firmantes?.firmaContador ?? null,
      registroDelContador: firmantes?.registroDelContador ?? null,
    },
  };
}
