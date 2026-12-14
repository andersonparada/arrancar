import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PlanDeDocumento } from '../../../dominio/plan-de-documento.js';
import { planDeSalida } from '../../../dominio/salida-por-consumo.js';
import type { DocumentoDto, SolicitudDeSalida, VistaDelKardex } from '../../dto/documento.dto.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import { eventoDeSalida } from '../../kardex/eventos-del-kardex.js';
import { RegistradorDeDocumento } from '../../kardex/registrador-de-documento.js';
import { ResolutorDeRenglones, type RenglonesResueltos } from '../../kardex/resolutor-de-renglones.js';
import { documentoSegunLaVista } from '../../kardex/vista-del-kardex.js';
import { ActivoDeLaSalida } from './activo-de-la-salida.js';

/** El concepto que escribió el usuario o, si no, el que propone el primer artículo (INV-A10). */
function conceptoDeLaSalida(solicitud: SolicitudDeSalida, { renglones, articulos }: RenglonesResueltos): string | null {
  if (solicitud.conceptoDeGastoId) return solicitud.conceptoDeGastoId;
  return articulos.get(renglones[0]?.articuloId ?? '')?.conceptoDeGastoId ?? null;
}

/** El costo de lo que sale a una obra se capitaliza: sin factura que lo respalde, el contador debe revisarlo. */
export const AVISO_DE_ENTRADAS_SIN_DOCUMENTO =
  'Algún artículo de esta salida tiene entradas sin documento (producción propia, donación o aporte) en el mes: su costo en la obra no tiene factura que lo respalde.';

export class RegistrarSalida {
  private readonly registrador: RegistradorDeDocumento;
  private readonly resolutor: ResolutorDeRenglones;
  private readonly activo: ActivoDeLaSalida;

  constructor(private readonly dependencias: DependenciasDelKardex) {
    this.registrador = new RegistradorDeDocumento(dependencias);
    this.resolutor = new ResolutorDeRenglones(dependencias.catalogos);
    this.activo = new ActivoDeLaSalida(dependencias.activosFijos);
  }

  /**
   * Una salida por consumo (§6.5): mercadería que sale a gasto, con su concepto de gasto y su centro de costo, a obra o
   * uso propio de un activo en construcción (su costo pasa al activo, en la misma transacción) o al mantenimiento de un
   * activo. El costo lo pone el método de costeo; la salida nunca deja la existencia negativa, en ninguna fecha.
   * Publica `salida_registrada` al confirmar.
   * @throws DocumentoInvalido si falta el concepto de gasto o el activo, o no hay renglones.
   * @throws DestinoNoDisponible si el destino necesita Activos fijos y no está activo; DocumentoInvalido si `consumo_interno` se pide con Libro de compras activo.
   * @throws ActivoDeSalidaInvalido si el activo no existe, no está en construcción (obra) o está dado de baja (mantenimiento).
   * @throws RecursoNoEncontrado si algo de lo elegido no existe o no se ve.
   * @throws ExistenciaNegativa, MesCerrado, FechaAnteriorAlInicio, LoteObligatorio, UnidadSinConversion.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeSalida, vista: VistaDelKardex): Promise<DocumentoDto> {
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    const dto = await unidadDeTrabajo.ejecutar(operador, async () => {
      const { registro, articulos, dto } = await this.guardar(operador, solicitud);
      const { documento, movimientos } = registro;
      await publicadorEventos.publicar([
        eventoDeSalida({ empresaId: operador.empresaId, documento, movimientos, articulos }),
        ...registro.eventosDeRecalculo,
      ]);
      return dto;
    });
    return documentoSegunLaVista(dto, vista);
  }

  private async guardar(operador: Operador, solicitud: SolicitudDeSalida) {
    const { almacen, catalogos, consultas, libroDeCompras, activosFijos, politicasDeObra } = this.dependencias;
    await almacen.bloquear(solicitud.renglones.map((renglon) => renglon.articuloId));
    const resueltos = await this.resolutor.resolver(solicitud.renglones);
    const plan = planDeSalida({
      ...solicitud,
      conceptoDeGastoId: conceptoDeLaSalida(solicitud, resueltos),
      conLibroDeCompras: await libroDeCompras.estaActivo(operador),
      conActivosFijos: await activosFijos.estaActivo(operador),
      exigirUsoDeLaObra: await politicasDeObra.exigeUsoDeLaObra(operador),
      renglones: resueltos.renglones,
    });
    await catalogos.exigirReferencias({ ...solicitud, conceptoDeGastoId: plan.conceptoDeGastoId });
    await this.activo.exigirValido(operador, plan);
    const registro = await this.registrador.registrar(operador, { plan, articulos: resueltos.articulos });
    await this.activo.llevarElCosto(operador, { plan, registro });
    const dto = await consultas.documento(registro.documento.id);
    const avisos = await this.avisosDeLaObra(operador, { plan, solicitud });
    return { registro, articulos: resueltos.articulos, dto: { ...dto, avisos: [...dto.avisos, ...avisos] } };
  }

  /** A obra: avisa si algún artículo tiene entradas sin documento en el mes, porque su costo no tiene factura (U-6). */
  private async avisosDeLaObra(
    operador: Operador,
    { plan, solicitud }: { plan: PlanDeDocumento; solicitud: SolicitudDeSalida },
  ): Promise<string[]> {
    if (plan.destino !== 'obra_de_activo_fijo') return [];
    if (!(await this.dependencias.politicasDeObra.avisaEntradasSinDocumento(operador))) return [];
    const desde = `${plan.fecha.slice(0, 8)}01`;
    const articuloIds = solicitud.renglones.map((renglon) => renglon.articuloId);
    const sinDocumento = await this.dependencias.almacen.articulosConEntradasSinDocumento(articuloIds, {
      desde,
      hasta: plan.fecha,
    });
    return sinDocumento.length === 0 ? [] : [AVISO_DE_ENTRADAS_SIN_DOCUMENTO];
  }
}
