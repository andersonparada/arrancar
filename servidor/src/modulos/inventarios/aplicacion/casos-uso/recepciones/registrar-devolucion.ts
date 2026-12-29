import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { planDeDevolucion, type EntradaDevolvible, type RenglonDevuelto } from '../../../dominio/devolucion.js';
import { aCentavosEnteros } from '../../../dominio/decimales.js';
import { LineaNoRecibible } from '../../../dominio/errores-de-recepcion.js';
import { type LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import type { DocumentoDto, RenglonSolicitado, VistaDelKardex } from '../../dto/documento.dto.js';
import type { SolicitudDeDevolucion } from '../../dto/por-recibir.dto.js';
import { eventoDeDevolucion } from '../../kardex/eventos-de-recepciones.js';
import { RegistradorDeDocumento } from '../../kardex/registrador-de-documento.js';
import { ResolutorDeRenglones } from '../../kardex/resolutor-de-renglones.js';
import { documentoSegunLaVista } from '../../kardex/vista-del-kardex.js';
import { avisosDeNotaSinMarca } from './aviso-de-nota.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';

export class RegistrarDevolucionAProveedor {
  private readonly registrador: RegistradorDeDocumento;
  private readonly resolutor: ResolutorDeRenglones;

  constructor(private readonly dependencias: DependenciasDeRecepciones) {
    this.registrador = new RegistradorDeDocumento(dependencias);
    this.resolutor = new ResolutorDeRenglones(dependencias.catalogos);
  }

  /**
   * Devuelve a un proveedor mercadería de entradas de recepciones o del saldo inicial (INV-5e), respaldada por una línea de una nota de crédito de
   * la factura (§6.3). Sale de la bodega de las entradas al costo de cada una; con PEPS rebaja la capa de la entrada
   * devuelta (§7.4). Si el costo del artículo cambia en el kardex, lo recalcula. Publica `devolucion_a_proveedor`.
   * @throws RecursoNoEncontrado si una entrada no existe, no es de una recepción vigente o no se ve su bodega.
   * @throws LineaNoRecibible, LineaDescartada si la nota no se puede aplicar.
   * @throws NotaNoCorrespondeALasEntradas, DevolucionMayorQueLaEntrada, DocumentoInvalido, ExistenciaNegativa.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeDevolucion, vista: VistaDelKardex): Promise<DocumentoDto> {
    const { unidadDeTrabajo, publicadorEventos, consultas } = this.dependencias;
    const dto = await unidadDeTrabajo.ejecutar(operador, async () => {
      const { plan, articulos, lineasDeCompra, entradas } = await this.planear(solicitud);
      const [nota] = lineasDeCompra.values();
      const deLaNota = await this.avisosDeLaNota(operador, { nota: nota!, entradas });
      const avisos = [...plan.avisos, ...deLaNota];
      const registro = await this.registrador.registrar(operador, { plan, articulos });
      const { documento, movimientos } = registro;
      await publicadorEventos.publicar([
        eventoDeDevolucion({ empresaId: operador.empresaId, documento, movimientos, articulos, lineasDeCompra }),
        ...registro.eventosDeRecalculo,
      ]);
      return { ...(await consultas.documento(registro.documento.id)), avisos };
    });
    return documentoSegunLaVista(dto, vista);
  }

  private async planear(solicitud: SolicitudDeDevolucion) {
    const { lineas, almacen } = this.dependencias;
    await lineas.bloquear([solicitud.lineaId]);
    const nota = await this.nota(solicitud.lineaId);
    const ids = [...new Set(solicitud.renglones.map((renglon) => renglon.movimientoDeEntradaId))];
    const leer = () => this.entradas(ids, nota.documentoAfectadoId);
    await almacen.bloquear((await leer()).map((entrada) => entrada.articuloId));
    const entradas = new Map((await leer()).map((entrada) => [entrada.movimientoId, entrada]));
    const resueltos = await this.resolutor.resolver(this.solicitados(solicitud, entradas));
    const devueltos: RenglonDevuelto[] = resueltos.renglones.map((renglon, indice) => ({
      entrada: entradas.get(solicitud.renglones[indice]!.movimientoDeEntradaId)!,
      renglon,
    }));
    const { montoDeLaNota } = solicitud;
    const montoDeLaNotaCentavos = montoDeLaNota ? aCentavosEnteros(montoDeLaNota) : null;
    const plan = planDeDevolucion({ ...solicitud, nota, renglones: devueltos, montoDeLaNotaCentavos });
    const lineasDeCompra = new Map([[nota.lineaId, nota]]);
    return { plan, articulos: resueltos.articulos, lineasDeCompra, entradas: [...entradas.values()] };
  }

  /** El saldo inicial no tiene líneas del libro: ahí el aviso de la nota sin marca sería falso. */
  private async avisosDeLaNota(
    operador: Operador,
    { nota, entradas }: { nota: LineaDeCompra; entradas: readonly EntradaDevolvible[] },
  ): Promise<string[]> {
    if (entradas.some((entrada) => entrada.deSaldoInicial)) return [];
    const lineaIds = entradas.map(({ lineaDeCompraId }) => lineaDeCompraId);
    return avisosDeNotaSinMarca(this.dependencias, operador, { nota, lineaIds });
  }

  private async entradas(ids: readonly string[], facturaId: string | null): Promise<EntradaDevolvible[]> {
    const entradas = await this.dependencias.recepciones.entradasDevolvibles(ids, facturaId);
    if (entradas.length !== ids.length) throw new RecursoNoEncontrado('La entrada');
    return entradas;
  }

  private async nota(lineaId: string): Promise<LineaDeCompra> {
    const [nota] = await this.dependencias.lineas.buscar([lineaId]);
    if (!nota) throw new LineaNoRecibible();
    return nota;
  }

  /** Cada renglón con el artículo y el lote de su entrada: la devolución siempre es de lo mismo que entró. */
  private solicitados(
    solicitud: SolicitudDeDevolucion,
    entradas: ReadonlyMap<string, EntradaDevolvible>,
  ): RenglonSolicitado[] {
    return solicitud.renglones.map((renglon) => {
      const entrada = entradas.get(renglon.movimientoDeEntradaId)!;
      return {
        articuloId: entrada.articuloId,
        loteId: entrada.loteId,
        cantidad: renglon.cantidad,
        unidadId: renglon.unidadId,
        costoTotal: null,
      };
    });
  }
}
