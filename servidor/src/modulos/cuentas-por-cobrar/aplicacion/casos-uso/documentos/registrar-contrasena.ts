import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { validarContrasena, type ContrasenaDelCliente } from '../../../dominio/contrasena-del-cliente.js';
import { etiquetaDe, type DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { ContrasenaDeVariosClientes } from '../../../dominio/errores.js';
import { datosDeDocumentoDto, type DocumentoPorCobrarDto } from '../../dto/documento-por-cobrar.dto.js';
import {
  dtoDelDocumento,
  exigirCargoVigente,
  type DependenciasDeEdicion,
} from '../../apoyo/documentos/dependencias-de-documentos.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';

interface Dependencias extends DependenciasDeEdicion {
  auditoria: Auditoria;
}

/**
 * Anota la contraseña que entregó el cliente (número, fecha y fecha probable de pago) en una o varias facturas a la vez
 * (VC-P16: basta con anotarla, no es un documento aparte). Todas deben ser cargos vigentes del mismo cliente. Si alguna
 * ya tenía contraseña, la corrige y lo audita (`corregir`, con cómo estaba).
 */
export class RegistrarContrasenaDelCliente extends CasoDeUsoConFuncion<
  { documentoIds: readonly string[]; contrasena: ContrasenaDelCliente },
  DocumentoPorCobrarDto[]
> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /**
   * @throws RecursoNoEncontrado si algún documento no existe.
   * @throws DocumentoNoEditable si alguno es un abono o no está vigente.
   * @throws ContrasenaDeVariosClientes si los documentos son de clientes distintos.
   * @throws ContrasenaInvalida si el número o las fechas no valen.
   */
  protected async correr(
    operador: Operador,
    pedido: { documentoIds: readonly string[]; contrasena: ContrasenaDelCliente },
  ): Promise<DocumentoPorCobrarDto[]> {
    const { documentos } = this.dependencias;
    const ids = [...new Set(pedido.documentoIds)];
    const guardados = await this.cargar(ids);
    const contrasena = validarContrasena(pedido.contrasena, guardados);
    await this.auditarLasCorregidas(guardados);
    await documentos.guardarContrasena(ids, contrasena);
    return unoPorUno(ids, (id) => dtoDelDocumento(this.dependencias, operador, id));
  }

  private async cargar(ids: readonly string[]): Promise<DocumentoPorCobrar[]> {
    const guardados = await this.dependencias.documentos.buscarVarios(ids);
    if (guardados.length !== ids.length) throw new RecursoNoEncontrado('El documento');
    guardados.forEach((documento) => exigirCargoVigente(documento, etiquetaDe(documento)));
    if (new Set(guardados.map(({ clienteId }) => clienteId)).size > 1) throw new ContrasenaDeVariosClientes();
    return guardados;
  }

  private async auditarLasCorregidas(guardados: readonly DocumentoPorCobrar[]): Promise<void> {
    for (const documento of guardados.filter(({ contrasenaDelCliente }) => contrasenaDelCliente !== null)) {
      await this.dependencias.auditoria.registrar({
        recurso: 'cuentas-por-cobrar.documentos',
        registroId: documento.id,
        accion: 'corregir',
        anterior: datosDeDocumentoDto(documento),
      });
    }
  }
}
