/**
 * La venta cuya factura rechazó la SAT, con toda la mercadería de vuelta, se anula sin pedirle nada al certificador:
 * ante la SAT no hay qué anular. El Libro de ventas deja su documento anulado y, si el mes ya se declaró, se rectifica
 * a la baja (FEL-C18A).
 */
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../../core/identidad/aplicacion/permisos-efectivos.js';
import {
  exigirLaMercaderiaDeVuelta,
  motivoDeAnulacionDeVenta,
} from '../../../../dominio/anulacion-de-venta-con-factura.js';
import { RechazadaConOtrosDocumentos } from '../../../../dominio/errores-de-facturas.js';
import { VentaInvalida } from '../../../../dominio/errores-de-ventas.js';
import { avisoDelMesDelIva } from '../../../../dominio/rechazada-de-otro-mes.js';
import type { SolicitudDeAnulacion } from '../../../dto/venta.dto.js';
import {
  bloquearVentaPorAnular,
  exigirPermisoDelMomento,
  type EjecucionDeLaAnulacion,
} from '../anulacion/ejecucion-de-la-anulacion.js';
import type { DependenciasDeTramites } from '../tramites/dependencias-de-tramites.js';
import {
  soltarLaSustituta,
  tieneOtrosPapeles,
  tomarRechazada,
  type DependenciasDeRechazada,
  type VentaRechazada,
} from './rechazada-por-resolver.js';

export class AnulacionDeLaRechazada {
  constructor(
    private readonly dependencias: DependenciasDeTramites & { rechazadas: DependenciasDeRechazada },
    private readonly ejecucion: EjecucionDeLaAnulacion,
  ) {}

  /**
   * @returns los avisos para quien anula.
   * @throws RechazadaConOtrosDocumentos, CancelacionSinLaMercaderia, SustitutaEnCamino y las de anular una venta.
   */
  async anular(
    operador: Operador,
    solicitud: SolicitudDeAnulacion,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<string[]> {
    const { motivo, hoy, rechazada, venta } = await this.revisar(operador, solicitud);
    const factura = { causa: 'rechazada_por_la_sat' as const, fecha: hoy };
    const anulacion = await this.ejecucion.preparar({
      ...{ operador, solicitud, venta, motivo, hoy, factura },
      // Con el mes ya declarado el motivo es el de la rectificación.
      motivoDelMesDeclarado: motivo,
    });
    const delPasado = exigirPermisoDelMomento(anulacion, asignaciones);
    const revision = await this.ejecucion.revisar(anulacion);
    const autorizada = await this.ejecucion.autorizar(anulacion, { delPasado, sinCaja: revision.sinCaja });
    const avisos = await this.ejecucion.ejecutar(anulacion, revision, autorizada);
    await this.dependencias.rechazadas.solicitudes.resolverRechazada(operador, venta.id, { como: 'venta_anulada' });
    return [...avisos, avisoDelMesDelIva(rechazada.fechaDeEntrega!)];
  }

  private async revisar(operador: Operador, solicitud: SolicitudDeAnulacion) {
    if (solicitud.causa || solicitud.fechaDeAnulacionSat) {
      throw new VentaInvalida('Una venta con la factura rechazada no lleva causa de anulación.');
    }
    const motivo = motivoDeAnulacionDeVenta(solicitud);
    exigirLaMercaderiaDeVuelta(solicitud.mercaderia);
    const venta = await bloquearVentaPorAnular(this.dependencias, solicitud.ventaId, {
      ...{ revisar: () => undefined, admiteLaRechazada: true },
    });
    const rechazada = await this.exigirSinPapeles(operador, venta.id);
    return { motivo, venta, rechazada, hoy: await this.dependencias.reloj.hoy(operador) };
  }

  private async exigirSinPapeles(operador: Operador, ventaId: string): Promise<VentaRechazada> {
    const { rechazadas, notasDeVenta, tramites } = this.dependencias;
    const rechazada = await tomarRechazada(rechazadas, ventaId);
    if (await tieneOtrosPapeles({ notas: notasDeVenta, tramites }, ventaId)) {
      throw new RechazadaConOtrosDocumentos();
    }
    await soltarLaSustituta(rechazadas, operador, ventaId);
    return rechazada;
  }
}
