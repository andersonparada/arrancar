import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { avisosDeBajaPorPeriodo, exigirEliminable } from '../../../dominio/baja-de-documento.js';
import type { DestinoDeDocumento } from '../../../dominio/destinos-de-documento.js';
import { DocumentoEliminado } from '../../../dominio/eventos.js';
import type { EliminacionDeDocumentoDto } from '../../dto/documento-ficha.dto.js';
import type {
  DocumentoGuardado,
  RepositorioDeDocumentosGuardados,
} from '../../puertos/puertos-de-baja-de-documentos.js';
import type { DestinosDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { EnlaceConLaBandeja } from '../../puertos/puertos-de-la-bandeja.js';
import type { ControlDePeriodos } from '../../puertos/puertos-de-periodos.js';
import type { RepositorioDeDatosFiscalesDeEmpresa } from '../../puertos/repositorios-de-datos-fiscales.js';
import { avisarEliminacion } from './destino-de-la-baja.js';
import { bajaDelPeriodo } from './credito-de-la-empresa.js';
import { exigirSinDeclaracion } from './declaracion-del-documento.js';
import { exigirSinConstanciaNiEntero, type DependenciasDeRetencionesDeLaBaja } from './retenciones-de-la-baja.js';
import { exigirPeriodoAbierto } from './guardia-del-periodo.js';
import type { GuardiaContableDeLaBaja } from './guardia-contable-de-la-baja.js';
import { dtoDeFicha, hechosDe } from './dto-de-ficha.js';
import { exigirQueLaBajaRespeteElTope, type DependenciasDelTopeDeLaBaja } from './tope-de-la-baja.js';

import { exigirSinRespaldoParaEliminar } from './respaldo-en-la-baja.js';

import type { PagosDelDocumento } from '../pagos/pagos-del-documento.js';

interface Dependencias extends DependenciasDeRetencionesDeLaBaja, DependenciasDelTopeDeLaBaja {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeDocumentosGuardados;
  destinos: DestinosDeDocumentos;
  control: ControlDePeriodos;
  /** La fila de la bandeja de DTE enlazada con el documento vuelve a `pendiente`. */
  bandeja: EnlaceConLaBandeja;
  auditoria: Auditoria;
  publicadorEventos: PublicadorEventos;
  reloj: Reloj;
  datosFiscalesDeEmpresa: RepositorioDeDatosFiscalesDeEmpresa;
  /** Pregunta a Contabilidad si el mes del documento ya cerró; sin ella (o sin Contabilidad) no se revisa. */
  guardiaContable?: GuardiaContableDeLaBaja;
  pagos?: PagosDelDocumento;
}

export interface PeticionDeEliminacion {
  documentoId: string;
  /** El destino que pide la eliminación (orden `eliminar_documento`): ya hizo lo suyo, así que no se le avisa. */
  origen?: DestinoDeDocumento;
}

/**
 * Elimina de verdad un documento «limpio»: vigente, sin procesar en el destino y sin notas de crédito ni de débito. Avisa al
 * destino (`documento_por_eliminar`) para que borre lo suyo, devuelve a `pendiente` su fila de la bandeja de DTE (la llave la impide borrar si no), lo audita con la ficha anterior, lo borra (líneas y
 * retenciones en cascada) y, tras confirmar, publica `documento_eliminado`. Si el período es anterior al mes actual
 * avisa que puede estar declarado. Lo que ya iba en
 * una declaración no se elimina si la empresa tiene crédito fiscal.
 */
export class EliminarDocumento {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws RecursoNoEncontrado si no existe.
   * @throws DocumentoYaDeclarado si iba en una declaración y la empresa tiene crédito fiscal (se anula).
   * @throws DocumentoYaAnulado, DocumentoProcesadoEnElDestino, DocumentoConNotas o NotaDeDebitoSostieneNotasDeCredito si no está limpio.
   * @throws DocumentoContabilizadoEnPeriodoCerrado si el mes de su fecha de efecto ya cerró en Contabilidad (se anula).
   * @throws DocumentoConConstancia o DocumentoConRetencionEnterada si una retención ya tiene constancia o entero: solo se anula.
   * @throws el error del destino si rechaza la eliminación.
   */
  async ejecutar(operador: Operador, peticion: PeticionDeEliminacion): Promise<EliminacionDeDocumentoDto> {
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { destino, avisos, fecha } = await this.eliminar(operador, peticion);
      const { documentoId } = peticion;
      await publicadorEventos.publicar([
        new DocumentoEliminado({ documentoId, empresaId: operador.empresaId, destino, fecha }),
      ]);
      return { avisos };
    });
  }

  private async eliminar(operador: Operador, { documentoId, origen }: PeticionDeEliminacion) {
    const { repositorio, destinos, auditoria } = this.dependencias;
    const guardado = await repositorio.buscar(documentoId, true);
    if (!guardado) throw new RecursoNoEncontrado('El documento');
    const baja = await this.exigirQueSePuedaEliminar(operador, guardado);
    const { destino } = guardado.documento;
    await avisarEliminacion(destinos, operador, { documentoId, destino, origen });
    await this.dependencias.bandeja.soltar(documentoId);
    await repositorio.eliminar(documentoId);
    await this.borrarFacturaAnteriorHuerfana(guardado);
    await auditoria.registrar({
      recurso: 'libro-de-compras.documentos',
      registroId: documentoId,
      accion: 'eliminar',
      anterior: dtoDeFicha(guardado),
    });
    const hoy = await this.dependencias.reloj.hoy(operador);
    return { destino, fecha: hoy, avisos: avisosDeBajaPorPeriodo(baja, hoy) };
  }

  /** Todo lo que impide eliminar; devuelve lo que el período dice para los avisos. */
  private async exigirQueSePuedaEliminar(operador: Operador, guardado: DocumentoGuardado) {
    const { control, datosFiscalesDeEmpresa, guardiaContable } = this.dependencias;
    const { id, periodo, fechaEmision } = guardado.documento;
    exigirSinRespaldoParaEliminar(guardado);
    exigirEliminable(hechosDe(guardado));
    await this.dependencias.pagos?.antesDeEliminar(id);
    await exigirQueLaBajaRespeteElTope(this.dependencias, guardado);
    await exigirPeriodoAbierto(control, periodo);
    const baja = await bajaDelPeriodo(datosFiscalesDeEmpresa, operador.empresaId, periodo);
    await exigirSinDeclaracion(control, guardado, baja);
    await guardiaContable?.exigirMesAbierto(operador, fechaEmision);
    await exigirSinConstanciaNiEntero(this.dependencias, id);
    return baja;
  }

  /** Si era la última nota que citaba su factura del sistema anterior, la fila ya no sirve (el rastro va en la auditoría). */
  private async borrarFacturaAnteriorHuerfana({ documento }: DocumentoGuardado): Promise<void> {
    if (documento.facturaAnterior) {
      await this.dependencias.facturasAnteriores.borrarSiNoTieneNotas(documento.facturaAnterior.id);
    }
  }
}
