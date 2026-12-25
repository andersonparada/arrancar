import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../../core/compartido/dominio/evento-dominio.js';
import { planDeDevolucionDeVenta } from '../../../../dominio/devolucion-de-venta.js';
import { eventoDeDevolucionDeVenta } from '../../../kardex/eventos-contables.js';
import { RegistradorDeDocumento, periodoDe } from '../../../kardex/registrador-de-documento.js';
import { AnularDocumento } from '../../movimientos/anular-documento.js';
import { sinDevoluciones } from '../anular-documento-de-origen.js';
import { renglonDeLaSalida } from './salidas-por-reemplazar.js';
import type { DatosDeReclasificacion, DependenciasDeReclasificacion, SalidaPorReemplazar } from './dependencias.js';

/**
 * Deja sin efecto una salida por venta: la de este mes se anula desde su origen; la de otro mes, o de un mes cerrado,
 * entra como devolución de hoy al costo de la salida. Se arma desde los movimientos, sin resolver los artículos, para
 * que uno inactivo no lo impida.
 */
export class QuitadorDeSalida {
  private readonly anulador: AnularDocumento;
  private readonly registrador: RegistradorDeDocumento;

  constructor(private readonly dependencias: DependenciasDeReclasificacion) {
    this.anulador = new AnularDocumento(dependencias, 'salida_por_venta', sinDevoluciones(dependencias));
    this.registrador = new RegistradorDeDocumento(dependencias);
  }

  /** @returns los eventos por publicar. @throws SalidaConDevoluciones, BodegaEnConteo, MesCerrado (el de hoy). */
  async quitar(operador: Operador, datos: DatosDeReclasificacion, salida: SalidaPorReemplazar) {
    const periodo = periodoDe(salida.documento.fecha);
    const deOtroMes = periodo !== periodoDe(datos.fecha);
    if (deOtroMes || (await this.dependencias.cierres.estaCerrado(periodo))) {
      return this.devolver(operador, datos, salida);
    }
    return this.anulador.anularEnLaTransaccion(operador, {
      documentoId: salida.documento.id,
      motivo: datos.motivo,
      moduloDelOrigen: datos.modulo,
    });
  }

  private async devolver(
    operador: Operador,
    { modulo, fecha, motivo }: DatosDeReclasificacion,
    salida: SalidaPorReemplazar,
  ): Promise<EventoDominio[]> {
    if (salida.renglones.length === 0) return [];
    const plan = planDeDevolucionDeVenta({
      fecha,
      origen: { modulo, documentoId: salida.origenId },
      observaciones: motivo,
      renglones: salida.renglones.map((original) => ({ salida: original, renglon: renglonDeLaSalida(original) })),
    });
    const ids = plan.renglones.map((renglon) => renglon.articuloId);
    const articulos = new Map((await this.dependencias.catalogos.articulos(ids)).map((a) => [a.id, a]));
    const { documento, movimientos, eventosDeRecalculo } = await this.registrador.registrar(operador, {
      plan,
      articulos,
    });
    const paraEventos = { empresaId: operador.empresaId, documento, movimientos, articulos };
    return [eventoDeDevolucionDeVenta(paraEventos, salida.renglones), ...eventosDeRecalculo];
  }
}
