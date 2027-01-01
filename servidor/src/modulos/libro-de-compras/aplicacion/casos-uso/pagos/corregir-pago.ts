import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { fechaPropiaDelPago } from '../../../dominio/calculo-de-pago.js';
import { DocumentoSinPagos } from '../../../dominio/errores-de-pagos.js';
import { FaltaConfirmarLaSalidaAMano } from '../../../dominio/errores-del-dinero-guardado.js';
import type { DatosDelPago } from '../../../dominio/solicitud-de-pago.js';
import type { ModulosDelPago, PagoGuardado } from '../../puertos/puertos-de-pagos.js';
import type { RepositorioDePagos } from '../../puertos/puertos-de-pagos.js';
import type { AnotadorDePagos, PagoAnotado } from './anotador-de-pagos.js';
import { exigirMotivo, pagoVigenteBloqueado } from './pago-vigente.js';
import type { DineroDeshecho, EfectivoDelPago } from './efectivo-del-pago.js';
import type { QuitadorDePagos } from './quitador-de-pagos.js';
import { reversionesDeLoAbsorbido } from './retencion-absorbida.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  pagos: RepositorioDePagos;
  anotador: AnotadorDePagos;
  quitador: QuitadorDePagos;
  reloj: Reloj;
  publicadorEventos: PublicadorEventos;
  modulosDelPago: ModulosDelPago;
  efectivo: EfectivoDelPago;
}

export interface PeticionDeCorregir {
  pagoId: string;
  datos: DatosDelPago;
  motivo: string;
  /** «Sí, ya la anulé»: solo para un pago cuya salida se anotó a mano. */
  salidaAManoAnulada?: boolean | undefined;
}

/** Corregir es quitar el pago y anotar otro que lo recuerda, por lo mismo que se entregó. */
export class CorregirPago {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws FaltaConfirmarLaSalidaAMano y lo que rechace quitar o anotar. */
  ejecutar(operador: Operador, peticion: PeticionDeCorregir): Promise<PagoAnotado> {
    const { unidadDeTrabajo, pagos, quitador } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const motivo = exigirMotivo(peticion.motivo);
      const pago = await pagoVigenteBloqueado(pagos, peticion.pagoId);
      await this.exigirSalidaAManoAnulada(operador, pago, peticion);
      await this.tomarTurno(operador, pago, peticion.datos);
      const fechaDelReemplazo = await this.fechaDelReemplazo(operador, pago, peticion.datos);
      const baja = { pago, motivo, accion: 'corregir' as const, fechaDelReemplazo };
      const deLaBaja = await quitador.quitar(operador, baja);
      const anotado = await this.anotarDeNuevo(operador, { pago, datos: peticion.datos, deLaBaja });
      await this.revertirLoAbsorbido(operador, anotado.pagoId);
      return { ...anotado, avisos: [...deLaBaja.avisos, ...anotado.avisos] };
    });
  }

  private async tomarTurno(operador: Operador, pago: PagoGuardado, { forma }: DatosDelPago): Promise<void> {
    if (pago.conMovimientoGuardado || forma === 'efectivo') await this.dependencias.efectivo.tomarTurno(operador);
  }

  private async fechaDelReemplazo(operador: Operador, pago: PagoGuardado, datos: DatosDelPago) {
    const { pagos, reloj, efectivo } = this.dependencias;
    const documento = await pagos.bloquearDocumento(pago.documentoId);
    if (!documento) throw new DocumentoSinPagos();
    const hoy = await reloj.hoy(operador);
    const fecha = fechaPropiaDelPago(documento, { sentido: pago.sentido, datos, hoy });
    return efectivo.fechaDelReemplazo(operador, { pago, datos, fecha });
  }

  private anotarDeNuevo(
    operador: Operador,
    { pago, datos, deLaBaja }: { pago: PagoGuardado; datos: DatosDelPago; deLaBaja: DineroDeshecho },
  ): Promise<PagoAnotado> {
    const { documentoId, sentido, id: corrigeAId, monto, retencionNoPracticada, tratoDeLaRetencion } = pago;
    return this.dependencias.anotador.anotar(operador, {
      ...{ documentoId, sentido, corrigeAId, notaId: pago.notaId ?? undefined, datos },
      corregido: { monto, retencionNoPracticada, tratoDeLaRetencion },
      movimientoYaElegido: datos.movimientoBancarioId === pago.movimientoBancarioId,
      causaDeHoy: deLaBaja.causaDeHoy,
    });
  }

  /** Sin esto, la salida anotada a mano y la automática bajarían dos veces el mismo dinero. */
  private async exigirSalidaAManoAnulada(
    operador: Operador,
    pago: PagoGuardado,
    { salidaAManoAnulada }: PeticionDeCorregir,
  ): Promise<void> {
    const aMano = pago.sentido === 'pago' && pago.conDineroGuardado && !pago.conMovimientoGuardado;
    if (!aMano || salidaAManoAnulada === true) return;
    if ((await this.dependencias.modulosDelPago.activos(operador)).ventas) throw new FaltaConfirmarLaSalidaAMano();
  }

  /** En una factura anulada la pérdida del pago nuevo tampoco existe. */
  private async revertirLoAbsorbido(operador: Operador, pagoId: string): Promise<void> {
    const { pagos, reloj, publicadorEventos } = this.dependencias;
    const nuevo = await pagos.buscar(pagoId);
    const documento = nuevo && (await pagos.bloquearDocumento(nuevo.documentoId));
    if (!documento?.anulado) return;
    const fecha = await reloj.hoy(operador);
    await publicadorEventos.publicar(reversionesDeLoAbsorbido(operador, { documento, pagos: [nuevo!], fecha }));
  }
}
