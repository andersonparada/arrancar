import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { planDeSalidaPorVenta } from '../../../dominio/salida-por-venta.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type { DatosParaEventos } from '../../kardex/eventos-del-kardex.js';
import { eventoDeSalidaPorVenta } from '../../kardex/eventos-contables.js';
import type { RenglonesResueltos } from '../../kardex/resolutor-de-renglones.js';
import { RegistroConOrigen } from '../../kardex/registro-con-origen.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';

type Datos = OrdenesEntreModulos['inventarios.registrar_salida_por_venta']['datos'];

/**
 * La orden `inventarios.registrar_salida_por_venta`: saca de la bodega de la caja lo vendido, al costo del método.
 * Responde su costo y el de cada renglón; es idempotente por origen (ver `RegistroConOrigen`).
 */
export class RegistrarSalidaPorVenta extends RegistroConOrigen<Datos> {
  constructor(dependencias: DependenciasDeVentas) {
    super(dependencias, 'salida_por_venta');
  }

  protected planDe(orden: Datos, resueltos: RenglonesResueltos) {
    return planDeSalidaPorVenta({
      fecha: orden.fecha,
      bodegaId: orden.bodegaId,
      origen: orden.origen,
      observaciones: orden.observaciones ?? null,
      renglones: resueltos.renglones,
    });
  }

  protected override eventosDelDocumento(datos: DatosParaEventos): EventoDominio[] {
    return [eventoDeSalidaPorVenta(datos)];
  }
}
