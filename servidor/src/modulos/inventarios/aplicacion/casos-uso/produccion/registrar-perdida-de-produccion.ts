import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { esSobrante, pideSoporte, type LineaDeAjusteEscrita } from '../../../dominio/ajuste.js';
import { exigirExistencia } from '../../../dominio/apartado-por-perdida.js';
import { aMovimientoDeCantidad } from '../../../dominio/costeo/movimientos-del-kardex.js';
import {
  DocumentoInvalido,
  ElementoInactivo,
  FechaAnteriorAlInicio,
  MesCerrado,
} from '../../../dominio/errores-de-kardex.js';
import { avisosAlRegistrar } from '../../../dominio/regla-de-iva.js';
import { revisarFechaDeSoporte } from '../../../dominio/soporte-de-faltante.js';
import type { LineaDeAjusteSolicitada } from '../../dto/ajuste.dto.js';
import { periodoDe } from '../../kardex/registrador-de-documento.js';
import type { AjusteGuardado } from '../../puertos/repositorio-de-ajustes.js';
import { ajusteNuevo } from '../ajustes/ajuste-nuevo.js';
import { AprobadorDeAjuste } from '../ajustes/aprobador-de-ajuste.js';
import { CORRELATIVO_DE_AJUSTES, type DependenciasDeAjustes } from '../ajustes/dependencias-de-ajustes.js';
import { ResolutorDeLineasDeAjuste } from '../ajustes/resolutor-de-lineas-de-ajuste.js';

type Orden = OrdenesEntreModulos['inventarios.registrar_perdida_de_produccion'];
type Pedido = Orden['datos'];

const comoSolicitada = (linea: Pedido['lineas'][number]): LineaDeAjusteSolicitada => ({
  articuloId: linea.articuloId,
  loteId: linea.loteId ?? null,
  cantidad: `-${linea.cantidad}`,
  unidadId: linea.unidadId ?? null,
  causa: linea.causa,
  movimientoDeOrigenId: null,
  soporteNumero: linea.soporteNumero ?? null,
  soporteFecha: linea.soporteFecha ?? null,
  costoTotal: null,
  observacion: null,
});

/** La orden `inventarios.registrar_perdida_de_produccion` (PRO-0b): el ajuste de lo perdido al producir. */
export class RegistrarPerdidaDeProduccion {
  private readonly resolutor: ResolutorDeLineasDeAjuste;
  private readonly aprobador: AprobadorDeAjuste;

  constructor(private readonly dependencias: DependenciasDeAjustes) {
    this.resolutor = new ResolutorDeLineasDeAjuste(dependencias);
    this.aprobador = new AprobadorDeAjuste(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado, ElementoInactivo, AjusteInvalido, DocumentoInvalido, FechaAnteriorAlInicio,
   * MesCerrado, BodegaEnConteo, ExistenciaNegativa, CantidadApartadaPorPerdida.
   */
  ejecutar(operador: Operador, pedido: Pedido): Promise<Orden['respuesta']> {
    const { unidadDeTrabajo, publicadorEventos, almacen } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // Los candados primero: con ellos el mes no se puede cerrar mientras se anota.
      await almacen.bloquear(pedido.lineas.map((linea) => linea.articuloId));
      await this.revisarBodegaYFecha(operador, pedido);
      const { ajuste, avisos } = await this.guardar(operador, pedido);
      await this.exigirQueSePuedaApartar(ajuste);
      const aprobado = await this.aprobarSiCorresponde(operador, ajuste, pedido.puedeAprobar);
      await publicadorEventos.publicar(aprobado?.eventos ?? []);
      return {
        ajusteId: ajuste.id,
        numero: ajuste.numero,
        estado: aprobado ? ('aprobado' as const) : ('por_aprobar' as const),
        avisos: [...new Set([...avisos, ...(aprobado?.avisos ?? [])])],
      };
    });
  }

  private async revisarBodegaYFecha(operador: Operador, { bodegaId, fecha }: Pedido): Promise<void> {
    const { catalogos, reloj, cargaInicial, cierres, conteoEnCurso } = this.dependencias;
    const bodega = await catalogos.bodega(bodegaId);
    if (!bodega) throw new RecursoNoEncontrado('La bodega');
    if (!bodega.activo) throw new ElementoInactivo(`La bodega ${bodega.nombre}`);
    await conteoEnCurso.exigirLibre(bodegaId);
    if (fecha > (await reloj.hoy(operador))) throw new DocumentoInvalido('La fecha no puede ser futura.');
    const { fechaDeInicio } = await cargaInicial.obtener(operador);
    if (fechaDeInicio && fecha < fechaDeInicio) throw new FechaAnteriorAlInicio(fechaDeInicio);
    if (await cierres.estaCerrado(periodoDe(fecha))) throw new MesCerrado(periodoDe(fecha));
  }

  private async guardar(operador: Operador, pedido: Pedido) {
    const { correlativos, ajustes, fiscal, reloj } = this.dependencias;
    const { lineas } = await this.resolutor.resolver(pedido.lineas.map(comoSolicitada), pedido.bodegaId);
    await this.revisarSoportes(await reloj.hoy(operador), lineas);
    const { numero } = await correlativos.siguiente(CORRELATIVO_DE_AJUSTES, pedido.fecha);
    const datos = { numero, solicitud: pedido, lineas, creadoPor: operador.usuarioId };
    const ajuste = ajusteNuevo({ ...datos, origen: 'produccion' });
    await ajustes.agregar(ajuste);
    const causas = lineas.filter((linea) => !esSobrante(linea)).map((linea) => linea.causa);
    return { ajuste, avisos: avisosAlRegistrar(await fiscal.regimenDeIvaEn(pedido.fecha), causas) };
  }

  private async revisarSoportes(hoy: string, lineas: readonly LineaDeAjusteEscrita[]): Promise<void> {
    for (const { soporteNumero, soporteFecha } of lineas) {
      revisarFechaDeSoporte({ numero: soporteNumero, fecha: soporteFecha ?? null }, hoy);
    }
  }

  /** La pérdida no mueve nada todavía: se revisa aquí que la cantidad exista en su fecha y no esté ya apartada. */
  private async exigirQueSePuedaApartar(ajuste: AjusteGuardado): Promise<void> {
    const { almacen } = this.dependencias;
    for (const articuloId of new Set(ajuste.lineas.map((linea) => linea.articuloId))) {
      exigirExistencia({
        articuloId,
        movimientos: (await almacen.movimientosVigentes(articuloId)).map(aMovimientoDeCantidad),
        apartadas: await almacen.cantidadesApartadas([articuloId]),
        porAnotar: ajuste.id,
      });
    }
  }

  private async aprobarSiCorresponde(operador: Operador, ajuste: AjusteGuardado, puedeAprobar: boolean) {
    const { requiereAprobacion } = await this.dependencias.politica.paraEmpresa(operador);
    if (requiereAprobacion || !puedeAprobar || ajuste.lineas.some(pideSoporte)) return null;
    return this.aprobador.aprobar(operador, ajuste);
  }
}
