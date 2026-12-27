import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CausaDeDevolucion } from '../../../dominio/embargos/datos-de-autorizacion.js';
import {
  ResolucionInvalida,
  SinNadaDeMasQueDevolver,
  SolicitudYaPendiente,
} from '../../../dominio/embargos/errores-de-embargo.js';
import {
  deUnSoloBeneficiario,
  repartirLaDevolucion,
  totalDevolvible,
} from '../../../dominio/embargos/lineas-por-devolver.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import { documentoValido } from '../../../dominio/embargos/documento-de-respaldo.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import {
  exigirPermisosDeEmbargos,
  ubicacionDeLaOrden,
  type DependenciasDeEmbargos,
} from './dependencias-de-embargos.js';
import { guardarLaDevolucion } from './guardar-la-devolucion.js';
import { lineasDeLaCausa, loDeMasDe } from './medir-lo-de-mas.js';

export interface SolicitudDeDevolucionDeMas {
  causa: CausaDeDevolucion;
  /** El levantamiento que sustenta lo retenido tras el cese. */
  resolucionId?: string | null | undefined;
  documentoDeRespaldo: string;
  motivo: string;
}

type Datos = { descuentoId: string; solicitud: SolicitudDeDevolucionDeMas; vista: VistaDeDescuentos };

export class SolicitarDevolucionDeMas {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Pide devolver lo retenido de más por una causa, sin resolución: el monto lo mide el sistema y otra persona lo
   * autoriza.
   * @throws EmbargosSinPermiso, MontosSinPermiso, RecursoNoEncontrado, SolicitudYaPendiente o SinNadaDeMasQueDevolver.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEmbargos(datos.vista);
    const motivo = motivoValido(datos.solicitud.motivo);
    if (motivo === null) throw new ResolucionInvalida('Escriba el motivo (de 10 a 300 caracteres).');
    const documentoDeRespaldo = documentoValido(datos.solicitud.documentoDeRespaldo);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { descuentos, devoluciones, autorizaciones } = this.dependencias;
      const { descuentoId, solicitud } = datos;
      const ubicacion = await ubicacionDeLaOrden(descuentos, descuentoId);
      await devoluciones.bloquear(descuentoId);
      if (await autorizaciones.hayPendiente(descuentoId, 'devolver_de_mas')) throw new SolicitudYaPendiente();
      const lineas = await this.lineas(operador, datos);
      const { causa, resolucionId = null } = solicitud;
      const pedido = { ...ubicacion, tipo: 'devolver_de_mas' as const, causa, resolucionId, documentoDeRespaldo };
      return guardarLaDevolucion(this.dependencias, { ...pedido, motivo }, lineas);
    });
  }

  private async lineas(operador: Operador, { descuentoId, solicitud }: Datos) {
    const { lineas, beneficiarioDe } = await loDeMasDe(this.dependencias, operador, { descuentoId });
    const suyas = deUnSoloBeneficiario(lineasDeLaCausa(lineas, solicitud.causa), beneficiarioDe);
    if (suyas.length === 0) throw new SinNadaDeMasQueDevolver();
    return repartirLaDevolucion(suyas, totalDevolvible(suyas));
  }
}
