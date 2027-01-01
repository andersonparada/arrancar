import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type { MovimientoDelKardex } from '../../../dominio/costeo/movimientos-del-kardex.js';
import {
  avisoAlAnularUnaReclasificacion,
  quedoDeUnaVentaAnulada,
} from '../../../dominio/anulacion-de-reclasificacion.js';
import { TIPO_DE_MOVIMIENTO_POR_CLASE, type ClaseDeDocumento } from '../../../dominio/documento.js';
import { DocumentoInvalido } from '../../../dominio/errores-de-kardex.js';
import { AjusteDeUnaBaja } from '../../../dominio/errores-de-ligas.js';
import { DocumentoDeOtroModulo } from '../../../dominio/errores-de-venta.js';
import type { DocumentoDto, VistaDelKardex } from '../../dto/documento.dto.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import { EmisorDeCostos } from '../../kardex/emisor-de-costos.js';
import { eventoDeAnulacion } from '../../kardex/eventos-del-kardex.js';
import { avisarALaObra } from './aviso-a-la-obra.js';
import { exigirVigenteYAbierto } from './exigir-vigente-y-abierto.js';
import { exigirTipoSinCruce } from './tipo-sin-cruce.js';
import { MetodoDeLaEmpresa } from '../../kardex/metodo-de-la-empresa.js';
import { RecalculadorDeArticulo } from '../../kardex/recalculador-de-articulo.js';
import { documentoSegunLaVista } from '../../kardex/vista-del-kardex.js';
import type { DocumentoGuardado } from '../../puertos/repositorio-de-documentos.js';

/** El recurso de auditoría de cada clase (`inventarios.<plural del documento>`, §10.2). */
const RECURSO_DE_AUDITORIA: Record<ClaseDeDocumento, string> = {
  saldo_inicial: 'inventarios.saldos-iniciales',
  entrada_manual: 'inventarios.entradas',
  salida_por_consumo: 'inventarios.salidas',
  recepcion_de_compra: 'inventarios.recepciones',
  devolucion_a_proveedor: 'inventarios.devoluciones-a-proveedor',
  rebaja_de_costo: 'inventarios.rebajas-de-costo',
  costo_adicional: 'inventarios.costos-adicionales',
  salida_de_traslado: 'inventarios.traslados',
  entrada_de_traslado: 'inventarios.traslados',
  salida_especial: 'inventarios.salidas-especiales',
  ajuste: 'inventarios.ajustes',
  salida_por_venta: 'inventarios.salidas-por-venta',
  devolucion_de_venta: 'inventarios.devoluciones-de-venta',
  salida_a_produccion: 'inventarios.salidas-a-produccion',
  entrada_de_produccion: 'inventarios.entradas-de-produccion',
  devolucion_de_obra: 'inventarios.devoluciones-de-obra',
  entrada_por_facturar: 'inventarios.entradas-por-facturar',
  devolucion_por_facturar: 'inventarios.devoluciones-por-facturar',
  correccion_de_produccion: 'inventarios.correcciones-de-produccion',
};

/** Revisión extra de una clase antes de anular (por ejemplo, que una recepción no tenga devoluciones vigentes). */
export type GuardiaDeAnulacion = (documento: DocumentoGuardado) => Promise<void>;

export interface AnulacionPedida {
  documentoId: string;
  motivo: string;
  /**
   * El módulo que pide anular por la orden de su origen (A-14). Un documento con `modulo_de_origen` solo se anula con
   * ese mismo módulo aquí; sin él (la ruta de Inventarios) se rechaza, salvo lo que dejó una venta anulada (J-P1).
   */
  moduloDelOrigen?: string;
}

export function motivoValido(motivo: string): string {
  const limpio = motivo.trim();
  if (!limpio) throw new DocumentoInvalido('Escriba el motivo de la anulación.');
  if (limpio.length > 300) throw new DocumentoInvalido('El motivo no puede pasar de 300 caracteres.');
  return limpio;
}

/** S-21: con la ruta de Inventarios solo pasa lo que no tiene origen y lo que dejó una venta anulada. */
function exigirDelOrigen(documento: DocumentoGuardado, moduloDelOrigen: string | undefined): void {
  const { moduloDeOrigen } = documento;
  if (!moduloDeOrigen || moduloDeOrigen === moduloDelOrigen) return;
  if (!moduloDelOrigen && quedoDeUnaVentaAnulada(documento)) return;
  // La rebaja de una bonificación es de Inventarios mismo: se deshace con su baja.
  if (moduloDeOrigen === 'inventarios') throw new AjusteDeUnaBaja();
  throw new DocumentoDeOtroModulo(moduloDeOrigen);
}

/** El que dejó una venta anulada responde recordando que la existencia volvió a subir. */
function conAvisoDeReclasificacion(dto: DocumentoDto): DocumentoDto {
  if (!quedoDeUnaVentaAnulada(dto)) return dto;
  return { ...dto, avisos: [avisoAlAnularUnaReclasificacion({ bodega: dto.bodegaNombre ?? '', fecha: dto.fecha })] };
}

/** Anula un documento vigente de una clase (§3.8): sus movimientos dejan de valer y el costo se recalcula. */
export class AnularDocumento {
  private readonly recalculador: RecalculadorDeArticulo;
  private readonly metodo: MetodoDeLaEmpresa;
  private readonly emisor: EmisorDeCostos;

  constructor(
    private readonly dependencias: DependenciasDelKardex,
    private readonly clase: ClaseDeDocumento,
    private readonly guardia: GuardiaDeAnulacion = async () => {},
  ) {
    this.recalculador = new RecalculadorDeArticulo(dependencias.almacen, dependencias.metodos);
    this.metodo = new MetodoDeLaEmpresa(dependencias);
    this.emisor = new EmisorDeCostos(dependencias);
  }

  /**
   * Anula con motivo, en el mismo instante que deja la auditoría con cómo estaba. Solo en un mes abierto y si al quitar
   * sus movimientos ninguna existencia queda negativa en ninguna fecha. Publica `documento_anulado` (y
   * `costo_recalculado` si cambió el costo de salidas posteriores).
   * @throws RecursoNoEncontrado si no existe, no es de esa clase o el usuario no ve su bodega.
   * @throws BodegaEnConteo si la bodega está en un inventario físico que la bloquea.
   * @throws DocumentoYaAnulado, MesCerrado, ExistenciaNegativa, DocumentoInvalido (motivo).
   */
  async ejecutar(operador: Operador, pedido: AnulacionPedida, vista: VistaDelKardex): Promise<DocumentoDto> {
    const { unidadDeTrabajo, publicadorEventos, consultas } = this.dependencias;
    const motivo = motivoValido(pedido.motivo);
    const dto = await unidadDeTrabajo.ejecutar(operador, async () => {
      const eventos = await this.anularEnLaTransaccion(operador, { documentoId: pedido.documentoId, motivo });
      await publicadorEventos.publicar(eventos);
      return consultas.documento(pedido.documentoId);
    });
    return documentoSegunLaVista(conAvisoDeReclasificacion(dto), vista);
  }

  /**
   * Lo mismo que `ejecutar`, pero dentro de la unidad de trabajo de quien llama (el traslado recibido anula sus dos
   * mitades en una sola transacción). El motivo ya debe venir validado con `motivoValido`.
   */
  async anularEnLaTransaccion(operador: Operador, pedido: AnulacionPedida): Promise<EventoDominio[]> {
    const { almacen, documentos, existencias, consultas } = this.dependencias;
    const { documento, movimientos } = await this.cargarYBloquear(operador, pedido);
    // Lo que ordena otro módulo no se rechaza: su operación no puede quedar a medias.
    if (!pedido.moduloDelOrigen) await exigirTipoSinCruce(this.dependencias, operador, movimientos);
    const anterior = await consultas.documento(documento.id);
    await almacen.desactivarMovimientosDelDocumento(documento.id);
    const eventos = await this.recalcular(operador, { documento, movimientos });
    // Después de mandar las diferencias de los repartos: así el costo de la obra nunca queda negativo de paso.
    await avisarALaObra(this.dependencias, operador, documento);
    await existencias.mover(this.reversa(documento, movimientos));
    await documentos.anular(documento.id, { motivo: pedido.motivo, usuarioId: operador.usuarioId, ahora: new Date() });
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_AUDITORIA[documento.clase],
      registroId: documento.id,
      accion: 'anular',
      anterior,
      motivo: pedido.motivo,
    });
    return [eventoDeAnulacion(operador.empresaId, documento), ...eventos];
  }

  /** Toma los candados antes de revisar el estado: otra anulación del mismo documento espera y lo ve ya anulado. */
  private async cargarYBloquear(operador: Operador, { documentoId, moduloDelOrigen }: AnulacionPedida) {
    const { almacen } = this.dependencias;
    const movimientos = await almacen.movimientosDelDocumento((await this.buscar(documentoId)).id);
    await almacen.bloquear(movimientos.map((m) => m.articuloId));
    const documento = await this.buscar(documentoId);
    if (documento.bodegaId) await this.dependencias.conteoEnCurso.exigirLibre(documento.bodegaId);
    await exigirVigenteYAbierto(this.dependencias, operador, documento);
    exigirDelOrigen(documento, moduloDelOrigen);
    await this.guardia(documento);
    return { documento, movimientos };
  }

  private async buscar(documentoId: string): Promise<DocumentoGuardado> {
    const documento = await this.dependencias.documentos.buscar(documentoId);
    if (!documento || documento.clase !== this.clase) throw new RecursoNoEncontrado('El documento');
    return documento;
  }

  private async recalcular(
    operador: Operador,
    datos: { documento: DocumentoGuardado; movimientos: readonly MovimientoDelKardex[] },
  ): Promise<EventoDominio[]> {
    const { documento, movimientos } = datos;
    const metodo = await this.metodo.usarParaMover(operador, documento.fecha);
    const eventos: EventoDominio[] = [];
    for (const articuloId of [...new Set(movimientos.map((m) => m.articuloId))].sort()) {
      const cambios = await this.recalculador.recalcular({
        articuloId,
        metodo,
        causa: 'anulacion',
        documentoCausaId: documento.id,
        movimientosNuevos: new Set(),
        movimientosQuitados: movimientos,
        revisarCambios: this.dependencias.guardiaDeCierres?.(operador),
      });
      const { id: documentoId, fecha } = documento;
      const evento = await this.emisor.recalculo(operador, { causa: 'anulacion', documentoId, fecha, cambios });
      if (evento) eventos.push(evento);
    }
    return eventos;
  }

  /** Lo que el documento sumó a las existencias, al revés (la cantidad de cada movimiento ya lleva su signo). */
  private reversa(documento: DocumentoGuardado, movimientos: readonly MovimientoDelKardex[]) {
    if (TIPO_DE_MOVIMIENTO_POR_CLASE[documento.clase] === 'valor') return [];
    return movimientos
      .filter((m) => m.cantidad !== 0n)
      .map((m) => ({
        bodegaId: documento.bodegaId!,
        articuloId: m.articuloId,
        loteId: m.loteId,
        cantidad: -m.cantidad,
      }));
  }
}
