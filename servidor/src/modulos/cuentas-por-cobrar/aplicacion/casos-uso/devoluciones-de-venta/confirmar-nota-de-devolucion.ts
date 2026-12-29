import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SolicitudResuelta } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import {
  RECURSO_DE_LA_NOTA,
  type DependenciasDeDevolverConCertificador,
} from '../../apoyo/devoluciones-de-venta/certificada/dependencias.js';
import { ResolverLaNota } from '../../apoyo/devoluciones-de-venta/certificada/resolver-la-nota.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';
import type { DatosDeLaDevolucion } from '../../puertos/puertos-de-tramites-fel.js';

/** La respuesta del certificador a la nota de una devolución. Repetir el aviso no repite nada. */
export class ConfirmarNotaDeDevolucion extends CasoDeUsoConFuncion<SolicitudResuelta, void> {
  readonly requisito = bajandoElDinero(segunLaOperacion('Ejecuta una devolución que ya se autorizó al pedirla.'));
  private readonly resolver: ResolverLaNota;

  constructor(private readonly dependencias: DependenciasDeDevolverConCertificador) {
    super(dependencias.guardia);
    this.resolver = new ResolverLaNota(dependencias);
  }

  protected async correr(operador: Operador, aviso: SolicitudResuelta): Promise<void> {
    if (aviso.recurso !== RECURSO_DE_LA_NOTA || aviso.operacion !== 'emitir') return;
    const { tramites, devolucionesDeVenta } = this.dependencias;
    const pedido = await tramites.porId(aviso.documentoId);
    if (pedido) {
      // La venta primero: es el mismo orden de candados que al pedirla.
      await devolucionesDeVenta.bloquearVenta(pedido.ventaId);
      const vivo = await tramites.vivoDeLaVenta<DatosDeLaDevolucion>(pedido.ventaId);
      const loEspera = vivo?.id === pedido.id && vivo.estado === 'en_tramite';
      if (loEspera && vivo.solicitudId === aviso.solicitudId) await this.resolver.ejecutar(operador, aviso, vivo);
    }
    aviso.acusarRecibo();
  }
}
