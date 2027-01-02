import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { paraElDestino, type DocumentoDeCompra } from '../../../dominio/documento-de-compra.js';
import { datosDelEventoDeRegistro, type LineasGuardadas } from '../../../dominio/datos-del-evento-de-registro.js';
import { ANTES_DEL_PRIMER_CONTEO } from '../../../dominio/efectivo-guardado.js';
import { DocumentoRegistrado } from '../../../dominio/eventos.js';
import type { DocumentoRegistradoDto } from '../../dto/documento.dto.js';
import type { SolicitudSinResolver } from '../../dto/solicitud-de-documento.js';
import type {
  CompletadorDeDpi,
  CompletadorDeNit,
  RepositorioDeDocumentos,
} from '../../puertos/puertos-de-documentos.js';
import type { EnlaceConLaBandeja } from '../../puertos/puertos-de-la-bandeja.js';
import type { PagosDelDocumento } from '../pagos/pagos-del-documento.js';
import { dtoDeDocumento } from './dto-de-documento.js';
import { GuardadorDeDocumentos } from './guardador-de-documentos.js';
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
  /** «¿Ya se pagó?» con el destino propio. */
  pagos?: PagosDelDocumento;
}

export interface PeticionDeRegistro {
  solicitud: SolicitudSinResolver;
  /** El usuario tiene `libro-de-compras.retenciones.ajustar`. */
  puedeAjustarRetenciones: boolean;
  /** Al confirmar la bandeja: el movimiento del banco ya lo eligió alguien que puede ver Bancos. */
  movimientoYaElegido?: boolean;
}

/**
 * Registra una factura (de cualquier familia, incluida la especial), nota de crédito o recibo, con sus líneas y retenciones,
 * en una sola transacción: valida, calcula, completa el NIT o el DPI del proveedor si falta, guarda sus datos fiscales si no
 * los tenía, guarda, enlaza con su fila de la bandeja de DTE (si la hay) y manda el documento al destino (`<destino>.recibir_documento`). Si el destino lo rechaza, no queda nada. El evento
 * `libro-de-compras.documento_registrado` se publica dentro de la transacción: Contabilidad lo contabiliza ahí mismo.
 */
export class RegistrarDocumento {
  private readonly preparador: PreparadorDeDocumento;
  private readonly guardador: GuardadorDeDocumentos;

  constructor(private readonly dependencias: Dependencias) {
    this.preparador = new PreparadorDeDocumento(dependencias);
    this.guardador = new GuardadorDeDocumentos(dependencias);
  }

  /**
   * @throws DocumentoRepetido si ya hay uno igual en la empresa (la base rechaza el de otra empresa o cuenta).
   * @throws DestinoNoDisponible, AccesoDenegado o cualquier regla del dominio (ver `PreparadorDeDocumento`).
   */
  async ejecutar(operador: Operador, peticion: PeticionDeRegistro): Promise<DocumentoRegistradoDto> {
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    const { documento, avisos } = await unidadDeTrabajo.ejecutar(operador, async () => {
      await this.dependencias.pagos?.tomarTurnoDelDinero(operador, peticion.solicitud);
      const preparado = await this.preparador.preparar(operador, peticion.solicitud, {
        bloquearFactura: true,
        puedeAjustarRetenciones: peticion.puedeAjustarRetenciones,
        exigirDestino: true,
        bloquearPeriodo: true,
      });
      const { avisosDelDestino, lineas } = await this.guardar(operador, preparado, peticion.solicitud);
      const datos = datosDelEventoDeRegistro(preparado.documento, preparado.contextoDelEvento, lineas);
      await publicadorEventos.publicar([new DocumentoRegistrado(datos)]);
      const dePagos = await this.anotarPago(operador, preparado.documento, peticion);
      return { ...preparado, avisos: [...preparado.avisos, ...avisosDelDestino, ...dePagos] };
    });
    const avisosSinElDelConteo = avisos.filter((aviso) => aviso !== ANTES_DEL_PRIMER_CONTEO);
    return { documento: dtoDeDocumento(documento, true), avisos, avisosSinElDelConteo };
  }

  private async anotarPago(
    operador: Operador,
    documento: DocumentoDeCompra,
    { solicitud, movimientoYaElegido }: PeticionDeRegistro,
  ) {
    const { id: documentoId, destino, tipo } = documento;
    const documentoAfectadoId = solicitud.documentoAfectadoId ?? null;
    const { pago = null, dinero = null } = solicitud;
    const guardado = { documentoId, destino, tipo, documentoAfectadoId, pago, dinero, movimientoYaElegido };
    return (await this.dependencias.pagos?.alRegistrar(operador, guardado)) ?? [];
  }

  /** Guarda el documento, enlaza la bandeja, audita y lo manda al destino; devuelve los avisos del destino. */
  private async guardar(
    operador: Operador,
    preparado: DocumentoPreparado,
    solicitud: SolicitudSinResolver,
  ): Promise<{ avisosDelDestino: string[]; lineas: LineasGuardadas }> {
    const { documento } = preparado;
    const lineas = await this.guardador.guardar(operador, preparado, await this.lineasEnElPuente(operador, documento));
    const referenciaDeDestino = solicitud.referenciaDeDestino ?? null;
    const datos = { ...paraElDestino(documento), referenciaDeDestino };
    const avisosDelDestino = await this.dependencias.destinos.recibir(operador, documento.destino, datos);
    return { avisosDelDestino, lineas };
  }
  /** Las líneas marcadas como inventario van al puente solo si Inventarios está activo: si no, son gasto. */
  private async lineasEnElPuente(operador: Operador, documento: DocumentoDeCompra): Promise<Set<number>> {
    const activos = await this.dependencias.modulosActivos.activosPara(operador.cuentaId);
    if (!activos.has('inventarios')) return new Set();
    return new Set(documento.lineas.filter((linea) => linea.esInventario).map((linea) => linea.numero));
  }
}
