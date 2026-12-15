import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import type { ResultadoDeBaja, SolicitudDeBaja } from '../../dto/baja.dto.js';
import type { DependenciasDeBajas } from './dependencias-de-bajas.js';
import { fichaDeBaja } from './fichas-de-bajas.js';
import { SalidasDelHato } from './salidas-del-hato.js';

export class RegistrarBaja {
  private readonly salidas: SalidasDelHato;

  constructor(private readonly dependencias: DependenciasDeBajas) {
    this.salidas = new SalidasDelHato(dependencias);
  }

  /**
   * Da de baja un animal (muerte, robo, extravío, consumo interno, donación o devolución al propietario): lo saca del
   * hato y cierra a esa fecha su ubicación, categoría, propiedad, lote y lactancia. Devuelve los avisos fiscales del
   * tipo de baja (no bloquean). La venta tiene su propio caso de uso.
   * @throws PeriodoCerradoEnGanaderia si la fecha cae dentro del cierre de Ganadería.
   * @throws FechaFutura si la fecha es posterior a hoy.
   * @throws RecursoNoEncontrado si el animal no existe o no se ve.
   * @throws AnimalDadoDeBaja, EventoFueraDeLaVida, BajaAnteriorAUnMovimiento o DevolucionSoloDeGanadoAjeno si no puede salir.
   * @throws AnimalEnRetiro, MotivoMuyCorto o AccesoDenegado según el retiro de carne.
   * @throws BajaInvalida o MuerteSinCausa si los datos no cumplen las reglas del tipo de baja.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeBaja): Promise<ResultadoDeBaja> {
    const { unidadDeTrabajo, reloj, cierre } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha de la baja');
      await cierre.exigirAbierto(solicitud.fecha);
      const { baja, avisos } = await this.salidas.registrar(operador, { ...solicitud, ventaId: null });
      return { baja: await fichaDeBaja(this.dependencias, operador, baja.id.valor), avisos };
    });
  }
}
