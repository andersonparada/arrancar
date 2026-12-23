import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import {
  DocumentosAntesDeLaFechaDeInicio,
  NotasConFacturaDesdeLaFechaDeInicio,
  RetencionesDeSaldoInicialDesdeLaFechaDeInicio,
} from '../../../dominio/errores-de-fecha-de-inicio.js';
import type { RegistrosPorFechaDeInicio } from '../../puertos/puertos-de-fecha-de-inicio.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  registros: RegistrosPorFechaDeInicio;
}

/** Lo que trae el aviso `empresas.fecha_de_inicio_por_cambiar`. */
export interface AvisoDeFechaDeInicio {
  empresaId: string;
  /** La fecha nueva, `AAAA-MM-DD`. */
  fechaDeInicio: string;
}

/**
 * Responde al aviso `empresas.fecha_de_inicio_por_cambiar`, que llega dentro de la transacción de Empresas: rechaza la
 * fecha que deje fuera documentos del libro o mal clasificadas las notas y retenciones del sistema anterior.
 */
export class ValidarFechaDeInicio {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws DocumentosAntesDeLaFechaDeInicio, NotasConFacturaDesdeLaFechaDeInicio,
   *   RetencionesDeSaldoInicialDesdeLaFechaDeInicio.
   */
  ejecutar(operador: Operador, { empresaId, fechaDeInicio }: AvisoDeFechaDeInicio): Promise<void> {
    const { unidadDeTrabajo, registros } = this.dependencias;
    return unidadDeTrabajo.ejecutar({ ...operador, empresaId }, async () => {
      const { cantidad, primera } = await registros.documentosAntesDe(fechaDeInicio);
      if (primera !== null) throw new DocumentosAntesDeLaFechaDeInicio(fechaDeInicio, { cantidad, primera });
      const notas = await registros.notasConFacturaDesde(fechaDeInicio);
      if (notas.cantidad > 0) throw new NotasConFacturaDesdeLaFechaDeInicio(fechaDeInicio, notas);
      const retenciones = await registros.retencionesDeSaldoInicialDesde(fechaDeInicio);
      if (retenciones.cantidad > 0) {
        throw new RetencionesDeSaldoInicialDesdeLaFechaDeInicio(fechaDeInicio, retenciones);
      }
    });
  }
}
