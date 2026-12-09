import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { etiquetaDe } from '../../../dominio/documento-por-cobrar.js';
import { exigirVencimientoValido } from '../../../dominio/vencimiento.js';
import { datosDeDocumentoDto, type DocumentoPorCobrarDto } from '../../dto/documento-por-cobrar.dto.js';
import {
  documentoBloqueado,
  dtoDelDocumento,
  exigirCargoVigente,
  type DependenciasDeEdicion,
} from '../../apoyo/documentos/dependencias-de-documentos.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

interface Dependencias extends DependenciasDeEdicion {
  auditoria: Auditoria;
}

/** El documento ya cambiado y los avisos que no bloquean. */
export interface ResultadoDeCambiarVencimiento {
  documento: DocumentoPorCobrarDto;
  avisos: string[];
}

/**
 * Cambia el vencimiento de un cargo vigente (por ejemplo, el que se pactó distinto con el cliente). No puede ser anterior a
 * la emisión. Si el cargo ya no tiene saldo avisa, pero lo cambia. Audita `corregir` con el documento como estaba y el
 * vencimiento nuevo, en la misma transacción.
 */
export class CambiarVencimiento extends CasoDeUsoConFuncion<
  { id: string; vencimiento: string },
  ResultadoDeCambiarVencimiento
> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /**
   * @throws RecursoNoEncontrado si el documento no existe.
   * @throws DocumentoNoEditable si es un abono o ya no está vigente.
   * @throws VencimientoInvalido si vence antes de emitirse.
   */
  protected async correr(
    operador: Operador,
    pedido: { id: string; vencimiento: string },
  ): Promise<ResultadoDeCambiarVencimiento> {
    const { documentos, auditoria, consultas } = this.dependencias;
    const documento = await documentoBloqueado(documentos, pedido.id);
    const etiqueta = etiquetaDe(documento);
    exigirCargoVigente(documento, etiqueta);
    exigirVencimientoValido(documento.fechaEmision, pedido.vencimiento);
    const saldado = ((await consultas.buscar(documento.id))?.saldoCentavos ?? 1) <= 0;
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.documentos',
      registroId: documento.id,
      accion: 'corregir',
      anterior: { ...datosDeDocumentoDto(documento), vencimientoNuevo: pedido.vencimiento },
    });
    await documentos.cambiarVencimiento(documento.id, pedido.vencimiento);
    return {
      documento: await dtoDelDocumento(this.dependencias, operador, documento.id),
      avisos: saldado ? [`El documento ${etiqueta} ya está saldado: el vencimiento no cambia lo que se debe.`] : [],
    };
  }
}
