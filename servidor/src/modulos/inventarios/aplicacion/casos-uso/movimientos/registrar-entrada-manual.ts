import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { planDeEntradaManual } from '../../../dominio/entrada-manual.js';
import type { DocumentoDto, SolicitudDeEntrada, VistaDelKardex } from '../../dto/documento.dto.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import { AvisadorDelUmbral } from '../../kardex/avisador-del-umbral.js';
import { eventoDeEntrada } from '../../kardex/eventos-del-kardex.js';
import { RegistradorDeDocumento } from '../../kardex/registrador-de-documento.js';
import { ResolutorDeRenglones } from '../../kardex/resolutor-de-renglones.js';
import { documentoSegunLaVista } from '../../kardex/vista-del-kardex.js';

/** Solo a quien ya usa «Me llegó» y tiene el Libro de compras: a los demás no se les nombra. */
export const AVISO_DE_ME_LLEGO = 'Si es de un proveedor y falta la factura, use «Me llegó».';

export class RegistrarEntradaManual {
  private readonly registrador: RegistradorDeDocumento;
  private readonly resolutor: ResolutorDeRenglones;
  private readonly umbral: AvisadorDelUmbral;

  constructor(
    private readonly dependencias: DependenciasDelKardex,
    private readonly meLlego: { seUsa(): Promise<boolean> } = { seUsa: async () => false },
  ) {
    this.registrador = new RegistradorDeDocumento(dependencias);
    this.resolutor = new ResolutorDeRenglones(dependencias.catalogos);
    this.umbral = new AvisadorDelUmbral(dependencias.activosFijos);
  }

  /**
   * Una entrada manual (§6.4): mercadería que entra sin pasar por el libro (producción propia, donación recibida, aporte
   * u otra causa), con soporte escrito y el costo de cada renglón. Mueve el kardex y las existencias, y recalcula el
   * costo de las salidas posteriores si la fecha es anterior a movimientos ya registrados. Publica `entrada_registrada`
   * (y `costo_recalculado` si algo cambió) al confirmar.
   * @throws DocumentoInvalido si falta el soporte o un costo, o no hay renglones.
   * @throws RecursoNoEncontrado si la bodega, un artículo, una unidad o un lote no existen o no se ven.
   * @throws ExistenciaNegativa, MesCerrado, FechaAnteriorAlInicio, LoteObligatorio, UnidadSinConversion.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeEntrada, vista: VistaDelKardex): Promise<DocumentoDto> {
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    const dto = await unidadDeTrabajo.ejecutar(operador, async () => {
      const { registro, articulos, dto } = await this.guardar(operador, solicitud);
      const { documento, movimientos } = registro;
      await publicadorEventos.publicar([
        eventoDeEntrada({ empresaId: operador.empresaId, documento, movimientos, articulos }),
        ...registro.eventosDeRecalculo,
      ]);
      return dto;
    });
    return documentoSegunLaVista(dto, vista);
  }

  /** Guarda la entrada y arma sus avisos: los del plan y el del umbral de Activos fijos (AFI-9). */
  private async guardar(operador: Operador, solicitud: SolicitudDeEntrada) {
    const { almacen, consultas } = this.dependencias;
    await almacen.bloquear(solicitud.renglones.map((renglon) => renglon.articuloId));
    const resueltos = await this.resolutor.resolver(solicitud.renglones);
    const conLibro = await this.dependencias.libroDeCompras.estaActivo(operador);
    const plan = planDeEntradaManual({ ...solicitud, renglones: resueltos.renglones }, conLibro);
    const registro = await this.registrador.registrar(operador, { plan, articulos: resueltos.articulos });
    const avisos = [...plan.avisos, ...(await this.umbral.avisos(operador, resueltos))];
    if (conLibro && (await this.meLlego.seUsa())) avisos.push(AVISO_DE_ME_LLEGO);
    const dto = { ...(await consultas.documento(registro.documento.id)), avisos };
    return { registro, articulos: resueltos.articulos, dto };
  }
}
