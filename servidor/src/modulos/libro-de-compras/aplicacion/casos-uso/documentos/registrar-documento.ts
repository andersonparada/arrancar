import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { paraElDestino, type DocumentoDeCompra } from '../../../dominio/documento-de-compra.js';
import { datosDelEventoDeRegistro, type LineasGuardadas } from '../../../dominio/datos-del-evento-de-registro.js';
import { DocumentoRegistrado } from '../../../dominio/eventos.js';
import type { DocumentoConAvisosDto } from '../../dto/documento.dto.js';
import type { SolicitudSinResolver } from '../../dto/solicitud-de-documento.js';
import { DocumentoRepetido } from '../../errores.js';
import type {
  CompletadorDeDpi,
  CompletadorDeNit,
  RepositorioDeDocumentos,
} from '../../puertos/puertos-de-documentos.js';
import type { EnlaceConLaBandeja } from '../../puertos/puertos-de-la-bandeja.js';
import { GuardarDatosFiscalesDeProveedor } from '../datos-fiscales/guardar-datos-fiscales-de-proveedor.js';
import { auditarRegistro } from './auditoria-del-registro.js';
import { dtoDeDocumento } from './dto-de-documento.js';
import { exigirQueNoSeaDelSistemaAnterior, guardarLaFacturaAnterior } from './factura-anterior-al-registrar.js';
import {
  PreparadorDeDocumento,
  type DependenciasDelPreparador,
  type DocumentoPreparado,
} from './preparador-de-documento.js';

interface Dependencias extends DependenciasDelPreparador {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeDocumentos;
  completadorDeNit: CompletadorDeNit;
  completadorDeDpi: CompletadorDeDpi;
  /** Si el documento viene de la bandeja de DTE recibidos, su fila pasa a `registrado`. */
  bandeja: EnlaceConLaBandeja;
  auditoria: Auditoria;
  publicadorEventos: PublicadorEventos;
  modulosActivos: ModulosActivosDeLaCuenta;
}

export interface PeticionDeRegistro {
  solicitud: SolicitudSinResolver;
  /** El usuario tiene `libro-de-compras.retenciones.ajustar`. */
  puedeAjustarRetenciones: boolean;
}

/**
 * Registra una factura (de cualquier familia, incluida la especial), nota de crédito o recibo, con sus líneas y retenciones,
 * en una sola transacción: valida, calcula, completa el NIT o el DPI del proveedor si falta, guarda sus datos fiscales si no
 * los tenía, guarda, enlaza con su fila de la bandeja de DTE (si la hay) y manda el documento al destino (`<destino>.recibir_documento`). Si el destino lo rechaza, no queda nada. El evento
 * `libro-de-compras.documento_registrado` se publica dentro de la transacción: Contabilidad lo contabiliza ahí mismo.
 */
export class RegistrarDocumento {
  private readonly preparador: PreparadorDeDocumento;
  private readonly guardarDatosFiscales: GuardarDatosFiscalesDeProveedor;

  constructor(private readonly dependencias: Dependencias) {
    this.preparador = new PreparadorDeDocumento(dependencias);
    this.guardarDatosFiscales = new GuardarDatosFiscalesDeProveedor({
      unidadDeTrabajo: dependencias.unidadDeTrabajo,
      repositorio: dependencias.datosFiscalesDeProveedor,
      auditoria: dependencias.auditoria,
    });
  }

  /**
   * @throws DocumentoRepetido si ya hay uno igual en la empresa (la base rechaza el de otra empresa o cuenta).
   * @throws DestinoNoDisponible, AccesoDenegado o cualquier regla del dominio (ver `PreparadorDeDocumento`).
   */
  async ejecutar(operador: Operador, peticion: PeticionDeRegistro): Promise<DocumentoConAvisosDto> {
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    const { documento, avisos } = await unidadDeTrabajo.ejecutar(operador, async () => {
      const preparado = await this.preparador.preparar(operador, peticion.solicitud, {
        bloquearFactura: true,
        puedeAjustarRetenciones: peticion.puedeAjustarRetenciones,
        exigirDestino: true,
        bloquearPeriodo: true,
      });
      const { avisosDelDestino, lineas } = await this.guardar(operador, preparado, peticion.solicitud);
      const datos = datosDelEventoDeRegistro(preparado.documento, preparado.contextoDelEvento, lineas);
      await publicadorEventos.publicar([new DocumentoRegistrado(datos)]);
      return { ...preparado, avisos: [...preparado.avisos, ...avisosDelDestino] };
    });
    return { documento: dtoDeDocumento(documento, true), avisos };
  }

  /** Repetido, NIT y datos fiscales del proveedor, inserción, auditoría y orden al destino; devuelve los avisos del destino. */
  private async guardar(
    operador: Operador,
    preparado: DocumentoPreparado,
    solicitud: SolicitudSinResolver,
  ): Promise<{ avisosDelDestino: string[]; lineas: LineasGuardadas }> {
    const { repositorio, completadorDeNit, completadorDeDpi, destinos, auditoria } = this.dependencias;
    const { documento, nitParaCompletar, dpiParaCompletar, datosFiscalesPorGuardar } = preparado;
    const repetido = await repositorio.buscarRepetido(documento);
    if (repetido) throw new DocumentoRepetido(repetido.id);
    if (nitParaCompletar) await completadorDeNit.completar(operador, documento.proveedorId, nitParaCompletar);
    if (dpiParaCompletar) await completadorDeDpi.completar(operador, documento.proveedorId, dpiParaCompletar);
    if (datosFiscalesPorGuardar) {
      const datos = datosFiscalesPorGuardar.instantanea();
      await this.guardarDatosFiscales.ejecutar(operador, { proveedorId: documento.proveedorId, datos });
    }
    await exigirQueNoSeaDelSistemaAnterior(this.dependencias, documento);
    await guardarLaFacturaAnterior(this.dependencias, documento, preparado.facturaAnterior);
    const lineas = await repositorio.agregar(documento, await this.lineasEnElPuente(operador, documento));
    if (documento.autorizacionFel) await this.dependencias.bandeja.enlazar(documento.autorizacionFel, documento.id);
    await auditarRegistro(auditoria, documento, preparado);
    const referenciaDeDestino = solicitud.referenciaDeDestino ?? null;
    const datos = { ...paraElDestino(documento), referenciaDeDestino };
    return { avisosDelDestino: await destinos.recibir(operador, documento.destino, datos), lineas };
  }

  /** Las líneas marcadas como inventario van al puente solo si Inventarios está activo: si no, son gasto. */
  private async lineasEnElPuente(operador: Operador, documento: DocumentoDeCompra): Promise<Set<number>> {
    const activos = await this.dependencias.modulosActivos.activosPara(operador.cuentaId);
    if (!activos.has('inventarios')) return new Set();
    return new Set(documento.lineas.filter((linea) => linea.esInventario).map((linea) => linea.numero));
  }
}
