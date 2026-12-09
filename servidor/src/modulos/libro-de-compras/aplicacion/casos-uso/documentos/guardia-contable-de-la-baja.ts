import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { fechaDeEfectoDe } from '../../../dominio/datos-del-evento-de-registro.js';
import { DocumentoContabilizadoEnPeriodoCerrado } from '../../../dominio/errores-de-contabilidad.js';
import type { DatosDeLaEmpresaParaDocumentos } from '../../puertos/puertos-de-documentos.js';

/**
 * Antes de eliminar un documento pregunta a Contabilidad (`contabilidad.estado_de_la_fecha`) si el mes de su fecha de
 * efecto (la de la partida) ya cerró: con el mes cerrado solo se anula. Sin Contabilidad, siempre está abierto.
 */
export class GuardiaContableDeLaBaja {
  constructor(
    private readonly periodos: PeriodosContables,
    private readonly empresa: Pick<DatosDeLaEmpresaParaDocumentos, 'fechaDeInicio'>,
  ) {}

  /** @throws DocumentoContabilizadoEnPeriodoCerrado si el mes de la fecha de efecto ya cerró en Contabilidad. */
  async exigirMesAbierto(operador: Operador, fechaEmision: string): Promise<void> {
    const fechaDeEfecto = fechaDeEfectoDe(fechaEmision, await this.empresa.fechaDeInicio(operador));
    const estado = await this.periodos.estadoDe(operador, fechaDeEfecto);
    if (!estado.abierta) throw new DocumentoContabilizadoEnPeriodoCerrado(fechaDeEfecto);
  }
}
