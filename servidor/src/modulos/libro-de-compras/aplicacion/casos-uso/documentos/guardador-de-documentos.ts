import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { LineasGuardadas } from '../../../dominio/datos-del-evento-de-registro.js';
import { DocumentoRepetido } from '../../errores.js';
import type {
  CompletadorDeDpi,
  CompletadorDeNit,
  RepositorioDeDocumentos,
} from '../../puertos/puertos-de-documentos.js';
import type { EnlaceConLaBandeja } from '../../puertos/puertos-de-la-bandeja.js';
import { GuardarDatosFiscalesDeProveedor } from '../datos-fiscales/guardar-datos-fiscales-de-proveedor.js';
import { auditarRegistro } from './auditoria-del-registro.js';
import { exigirQueNoSeaDelSistemaAnterior, guardarLaFacturaAnterior } from './factura-anterior-al-registrar.js';
import type { DependenciasDelPreparador, DocumentoPreparado } from './preparador-de-documento.js';

export interface DependenciasDelGuardador extends DependenciasDelPreparador {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeDocumentos;
  completadorDeNit: CompletadorDeNit;
  completadorDeDpi: CompletadorDeDpi;
  /** Si el documento viene de la bandeja de DTE recibidos, su fila pasa a `registrado`. */
  bandeja: EnlaceConLaBandeja;
  auditoria: Auditoria;
}

/**
 * Lo que comparten registrar un documento y anotar la factura de un recibo: repetido, NIT y datos fiscales del
 * proveedor, inserción, enlace con la bandeja y auditoría. Corre dentro de la unidad de trabajo de quien llama.
 */
export class GuardadorDeDocumentos {
  private readonly guardarDatosFiscales: GuardarDatosFiscalesDeProveedor;

  constructor(private readonly dependencias: DependenciasDelGuardador) {
    this.guardarDatosFiscales = new GuardarDatosFiscalesDeProveedor({
      unidadDeTrabajo: dependencias.unidadDeTrabajo,
      repositorio: dependencias.datosFiscalesDeProveedor,
      auditoria: dependencias.auditoria,
    });
  }

  /** @throws DocumentoRepetido si ya hay uno igual en la empresa. */
  async guardar(
    operador: Operador,
    preparado: DocumentoPreparado,
    enPuente: ReadonlySet<number>,
  ): Promise<LineasGuardadas> {
    const { repositorio, auditoria, bandeja } = this.dependencias;
    const { documento } = preparado;
    const repetido = await repositorio.buscarRepetido(documento);
    if (repetido) throw new DocumentoRepetido(repetido.id);
    await this.completarProveedor(operador, preparado);
    await exigirQueNoSeaDelSistemaAnterior(this.dependencias, documento);
    await guardarLaFacturaAnterior(this.dependencias, documento, preparado.facturaAnterior);
    const lineas = await repositorio.agregar(documento, enPuente);
    if (documento.autorizacionFel) await bandeja.enlazar(documento.autorizacionFel, documento.id);
    await auditarRegistro(auditoria, documento, preparado);
    return lineas;
  }

  private async completarProveedor(operador: Operador, preparado: DocumentoPreparado): Promise<void> {
    const { completadorDeNit, completadorDeDpi } = this.dependencias;
    const { documento, nitParaCompletar, dpiParaCompletar, datosFiscalesPorGuardar } = preparado;
    if (nitParaCompletar) await completadorDeNit.completar(operador, documento.proveedorId, nitParaCompletar);
    if (dpiParaCompletar) await completadorDeDpi.completar(operador, documento.proveedorId, dpiParaCompletar);
    if (!datosFiscalesPorGuardar) return;
    const datos = datosFiscalesPorGuardar.instantanea();
    await this.guardarDatosFiscales.ejecutar(operador, { proveedorId: documento.proveedorId, datos });
  }
}
