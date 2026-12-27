import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import type { ResultadoDeBaja, SolicitudDeBaja, SolicitudDeBajaDeLote } from '../../dto/baja.dto.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import { lotesBloqueados, yaCapturado } from '../movimientos-de-lote/libro-del-lote.js';
import type { DependenciasDeBajas } from './dependencias-de-bajas.js';
import { fichaDeBaja } from './fichas-de-bajas.js';
import { SalidaPedidaDeLote } from './salida-pedida-de-lote.js';
import { SalidasDelHato } from './salidas-del-hato.js';

export class RegistrarBaja {
  private readonly salidas: SalidasDelHato;
  private readonly deLote: SalidaPedidaDeLote;

  constructor(private readonly dependencias: DependenciasDeBajas) {
    this.salidas = new SalidasDelHato(dependencias);
    this.deLote = new SalidaPedidaDeLote(dependencias);
  }

  /**
   * Da de baja un animal o cabezas de un lote (muerte, robo, extravío, consumo interno, donación o devolución al
   * propietario). El animal sale del hato y se cierra a esa fecha su ubicación, categoría, propiedad, lote y lactancia;
   * las cabezas salen del libro de su lote. Devuelve los avisos fiscales del tipo de baja (no bloquean). La venta tiene
   * su propio caso de uso.
   * @throws PeriodoCerradoEnGanaderia si la fecha cae dentro del cierre de Ganadería.
   * @throws FechaFutura si la fecha es posterior a hoy.
   * @throws RecursoNoEncontrado si el animal o el lote no existe o no se ve.
   * @throws AnimalDadoDeBaja, EventoFueraDeLaVida, BajaAnteriorAUnMovimiento o DevolucionSoloDeGanadoAjeno si no puede salir.
   * @throws AnimalEnRetiro, MotivoMuyCorto o AccesoDenegado según el retiro de carne.
   * @throws BajaInvalida o MuerteSinCausa si los datos no cumplen las reglas del tipo de baja.
   * @throws LoteDeOtroManejo, LoteCerrado, SaldoDeLoteInsuficiente o ClaveDeCapturaReutilizada, en las de un lote.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeBaja | SolicitudDeBajaDeLote): Promise<ResultadoDeBaja> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const previa = 'loteId' in solicitud ? await this.yaRegistrada(operador, solicitud) : null;
      const { bajaId, avisos } = previa ?? (await this.registrar(operador, solicitud));
      return { baja: await fichaDeBaja(this.dependencias, operador, bajaId), avisos };
    });
  }

  private async registrar(operador: Operador, solicitud: SolicitudDeBaja | SolicitudDeBajaDeLote) {
    const { reloj, cierre } = this.dependencias;
    exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha de la baja');
    await cierre.exigirAbierto(solicitud.fecha);
    const { baja, avisos } =
      'loteId' in solicitud
        ? await this.deLote.registrar(operador, solicitud)
        : await this.salidas.registrar(operador, { ...solicitud, ventaId: null });
    return { bajaId: baja.id.valor, avisos };
  }

  /** El reintento de una baja de cabezas: la clave de captura evita sacarlas dos veces. */
  private async yaRegistrada(operador: Operador, solicitud: SolicitudDeBajaDeLote) {
    const { claveDeCaptura: clave, loteId, fecha, categoria, cabezas } = solicitud;
    await lotesBloqueados(this.dependencias, [loteId]);
    const captura = { clave, renglones: [{ renglon: 1, loteId, fecha, categoria, cabezas }] };
    if (!(await yaCapturado(operador, this.dependencias, captura))) return null;
    const [guardado] = await this.dependencias.movimientos.porClave(clave);
    const { bajaId } = guardado!.movimiento.instantanea();
    const baja = bajaId === null ? null : await this.dependencias.repositorio.buscar(Identificador.desde(bajaId));
    // La clave de una venta (aunque sea de una sola línea) no es el reintento de una baja.
    if (bajaId === null || !baja || baja.instantanea().ventaId !== null) throw new ClaveDeCapturaReutilizada();
    return { bajaId, avisos: [] };
  }
}
