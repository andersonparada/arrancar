import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  planDeDevolucionDeObra,
  type RenglonDeObraDevuelto,
  type SalidaDeObra,
} from '../../../dominio/devolucion-de-obra.js';
import { CLASE_DE_COSTO_SEGUN_EL_USO } from '../../../dominio/documento.js';
import type { DocumentoDto, RenglonSolicitado, VistaDelKardex } from '../../dto/documento.dto.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import { RegistradorDeDocumento, type ResultadoDeRegistro } from '../../kardex/registrador-de-documento.js';
import { ResolutorDeRenglones, type RenglonesResueltos } from '../../kardex/resolutor-de-renglones.js';
import { eventoDeDevolucionDeObra } from '../../kardex/eventos-contables.js';
import { documentoSegunLaVista } from '../../kardex/vista-del-kardex.js';
import type { ConsultasDeObra } from '../../puertos/consultas-de-obra.js';

/** Lo que usa la devolución de obra: el kardex y las salidas a obra. */
export interface DependenciasDeObra extends DependenciasDelKardex {
  obra: ConsultasDeObra;
}

export interface SolicitudDeDevolucionDeObra {
  fecha: string;
  observaciones: string | null;
  renglones: { movimientoDeSalidaId: string; cantidad: string; unidadId: string | null }[];
}

/** Cada renglón con el artículo y el lote de su salida: la devolución siempre es de lo mismo que salió. */
const solicitados = (solicitud: SolicitudDeDevolucionDeObra, salidas: readonly SalidaDeObra[]): RenglonSolicitado[] =>
  solicitud.renglones.map((renglon, indice) => ({
    articuloId: salidas[indice]!.articuloId,
    loteId: salidas[indice]!.loteId,
    cantidad: renglon.cantidad,
    unidadId: renglon.unidadId,
    costoTotal: null,
  }));

export class RegistrarDevolucionDeObra {
  private readonly registrador: RegistradorDeDocumento;
  private readonly resolutor: ResolutorDeRenglones;

  constructor(private readonly dependencias: DependenciasDeObra) {
    this.registrador = new RegistradorDeDocumento(dependencias);
    this.resolutor = new ResolutorDeRenglones(dependencias.catalogos);
  }

  /**
   * La devolución de obra (U-7): mercadería que vuelve a su bodega desde una salida a obra, al costo vigente de esa salida.
   * En la misma transacción manda a Activos fijos un costo negativo (`origen = 'inventario'`) con la clase de costo de la
   * salida. Publica `costo_recalculado` si el costo de otras salidas cambió.
   * @throws RecursoNoEncontrado si una salida no existe, no es a obra vigente o no se ve su bodega.
   * @throws DevolucionDeObraDeVariasSalidas, DevolucionDeObraMayorQueLaSalida, DevolucionDeObraAntesDeLaSalida.
   * @throws CostoDeActivoNegativo, ActivoSinObraEnConstruccion (Activos fijos); MesCerrado, UnidadSinConversion, DocumentoInvalido.
   */
  async ejecutar(
    operador: Operador,
    solicitud: SolicitudDeDevolucionDeObra,
    vista: VistaDelKardex,
  ): Promise<DocumentoDto> {
    const { unidadDeTrabajo } = this.dependencias;
    const dto = await unidadDeTrabajo.ejecutar(operador, () => this.registrar(operador, solicitud));
    return documentoSegunLaVista(dto, vista);
  }

  private async registrar(operador: Operador, solicitud: SolicitudDeDevolucionDeObra): Promise<DocumentoDto> {
    const { consultas, publicadorEventos } = this.dependencias;
    const salidas = await this.salidasBloqueadas(solicitud);
    const { registro, articulos } = await this.guardar(operador, { solicitud, salidas });
    await this.devolverElCosto(operador, { salida: salidas[0]!, registro, fecha: solicitud.fecha });
    const { documento, movimientos, eventosDeRecalculo } = registro;
    const paraEventos = { empresaId: operador.empresaId, documento, movimientos, articulos };
    const evento = eventoDeDevolucionDeObra(paraEventos, salidas[0]!.activoFijoId);
    await publicadorEventos.publicar([evento, ...eventosDeRecalculo]);
    return consultas.documento(registro.documento.id);
  }

  private async guardar(
    operador: Operador,
    datos: { solicitud: SolicitudDeDevolucionDeObra; salidas: readonly SalidaDeObra[] },
  ): Promise<{ registro: ResultadoDeRegistro; articulos: RenglonesResueltos['articulos'] }> {
    const { solicitud, salidas } = datos;
    const resueltos = await this.resolutor.resolver(solicitados(solicitud, salidas));
    const renglones: RenglonDeObraDevuelto[] = resueltos.renglones.map((renglon, indice) => ({
      salida: salidas[indice]!,
      renglon,
    }));
    const plan = planDeDevolucionDeObra({ fecha: solicitud.fecha, observaciones: solicitud.observaciones, renglones });
    const registro = await this.registrador.registrar(operador, { plan, articulos: resueltos.articulos });
    return { registro, articulos: resueltos.articulos };
  }

  /** Lo que valió lo devuelto vuelve restando al costo del activo (el costo de la devolución sale ya recalculado). */
  private async devolverElCosto(
    operador: Operador,
    datos: { salida: SalidaDeObra; registro: ResultadoDeRegistro; fecha: string },
  ): Promise<void> {
    const { salida, registro, fecha } = datos;
    const centavos = registro.movimientos.reduce((suma, m) => suma + Number(m.costoTotal), 0);
    if (centavos === 0) return;
    await this.dependencias.activosFijos.recibirCosto(operador, {
      activoId: salida.activoFijoId,
      documentoDeInventarioId: registro.documento.id,
      fecha,
      montoCentavos: -centavos,
      claseDeCosto: CLASE_DE_COSTO_SEGUN_EL_USO[salida.usoDeLaObra],
    });
  }

  /** Toma el candado de los artículos y recién entonces lee lo ya devuelto: dos devoluciones de la misma salida se turnan. */
  private async salidasBloqueadas(solicitud: SolicitudDeDevolucionDeObra): Promise<SalidaDeObra[]> {
    const previas = await this.salidas(solicitud);
    await this.dependencias.almacen.bloquear(previas.map((salida) => salida.articuloId));
    return this.salidas(solicitud);
  }

  private async salidas(solicitud: SolicitudDeDevolucionDeObra): Promise<SalidaDeObra[]> {
    const ids = solicitud.renglones.map((renglon) => renglon.movimientoDeSalidaId);
    const encontradas = new Map(
      (await this.dependencias.obra.salidasDeObra([...new Set(ids)])).map((salida) => [salida.movimientoId, salida]),
    );
    return ids.map((id) => {
      const salida = encontradas.get(id);
      if (!salida) throw new RecursoNoEncontrado('La salida a obra');
      return salida;
    });
  }
}
