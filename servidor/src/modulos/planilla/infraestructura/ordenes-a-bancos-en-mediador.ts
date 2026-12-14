import { eq } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import '../../core/contratos/bancos.contratos.js';
import type { FormaDeAnulacion, MediosDePago } from '../../core/contratos/bancos.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { ModulosActivosDeLaCuenta } from '../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { movimientos } from '../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import type { MovimientoCreado, OrdenDeMovimiento, OrdenesABancos } from '../aplicacion/puertos/puertos-de-pagos.js';

/** El módulo que origina los movimientos de Bancos. */
export const MODULO_DE_ORIGEN = 'planilla';

const origenDe = (orden: Pick<OrdenDeMovimiento, 'documentoId' | 'esRetiroDeEfectivo'>) => ({
  modulo: MODULO_DE_ORIGEN,
  documentoId: orden.documentoId,
  ...(orden.esRetiroDeEfectivo ? { esRetiroDeEfectivo: true } : {}),
});

const textoOpcional = (clave: 'referencia', valor: string | undefined) => (valor ? { [clave]: valor } : {});

/**
 * Las órdenes a Bancos van por el mediador: Planilla no importa nada de ese módulo. Solo lee de sus tablas (la llave
 * `usaTablasDe`) la fecha y la cuenta de un movimiento que ya existe; la seguridad por empresa (RLS) la pone la base.
 */
export class OrdenesABancosEnMediador implements OrdenesABancos {
  constructor(private readonly modulosActivos: ModulosActivosDeLaCuenta) {}

  async estaActivo({ cuentaId }: Operador): Promise<boolean> {
    return (await this.modulosActivos.activosPara(cuentaId)).has('bancos');
  }

  medios(operador: Operador, fecha: string): Promise<MediosDePago> {
    return mediador.enviar(operador, 'bancos.medios_de_pago', { fecha });
  }

  async evaluarAprobacion(
    operador: Operador,
    pago: { tipo: 'cheque' | 'nota_de_debito'; beneficiario: string; montoCentavos: number; fecha: string },
  ): Promise<number> {
    const { aprobadores } = await mediador.enviar(operador, 'bancos.evaluar_aprobacion', pago);
    return aprobadores;
  }

  async registrarNota(
    operador: Operador,
    orden: OrdenDeMovimiento & { tipo: 'debito' | 'credito'; cuentaBancariaId: string },
  ): Promise<MovimientoCreado> {
    const nota = await mediador.enviar(operador, 'bancos.registrar_nota_de_origen', {
      origen: origenDe(orden),
      cuentaBancariaId: orden.cuentaBancariaId,
      tipo: orden.tipo,
      fecha: orden.fecha,
      montoCentavos: orden.montoCentavos,
      beneficiario: orden.beneficiario,
      conceptos: orden.conceptos,
      ...textoOpcional('referencia', orden.referencia),
    });
    return { movimientoId: nota.movimientoId, avisos: nota.avisos.map(({ mensaje }) => mensaje) };
  }

  async emitirCheque(
    operador: Operador,
    orden: OrdenDeMovimiento & { chequeraId: string; chequeId?: string; noNegociable: boolean },
  ): Promise<MovimientoCreado> {
    const cheque = await mediador.enviar(operador, 'bancos.emitir_cheque_de_origen', {
      origen: origenDe(orden),
      chequeraId: orden.chequeraId,
      ...(orden.chequeId ? { chequeId: orden.chequeId } : {}),
      fecha: orden.fecha,
      montoCentavos: orden.montoCentavos,
      beneficiario: orden.beneficiario,
      noNegociable: orden.noNegociable,
      conceptos: orden.conceptos,
      ...textoOpcional('referencia', orden.referencia),
    });
    return { movimientoId: cheque.movimientoId, avisos: cheque.avisos.map(({ mensaje }) => mensaje) };
  }

  async anularMovimiento(
    operador: Operador,
    anulacion: { documentoId: string; movimientoId: string; motivo: string; fecha: string },
  ): Promise<{ forma: FormaDeAnulacion; fechaDelInverso: string | null }> {
    const { forma, inversoId } = await mediador.enviar(operador, 'bancos.anular_movimiento_de_origen', {
      origen: origenDe(anulacion),
      movimientoId: anulacion.movimientoId,
      motivo: anulacion.motivo,
      fecha: anulacion.fecha,
    });
    return { forma, fechaDelInverso: inversoId === null ? null : await this.fechaDe(inversoId) };
  }

  async fijarDesglose(
    operador: Operador,
    desglose: { documentoId: string; movimientoId: string; conceptos: OrdenDeMovimiento['conceptos'] },
  ): Promise<void> {
    await mediador.enviar(operador, 'bancos.fijar_desglose_de_conceptos', {
      movimientoId: desglose.movimientoId,
      origen: origenDe(desglose),
      conceptos: desglose.conceptos,
    });
  }

  async cuentaDelMovimiento(movimientoId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ cuentaBancariaId: movimientos.cuentaBancariaId })
      .from(movimientos)
      .where(eq(movimientos.id, movimientoId));
    return fila?.cuentaBancariaId ?? null;
  }

  private async fechaDe(movimientoId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ fecha: movimientos.fecha })
      .from(movimientos)
      .where(eq(movimientos.id, movimientoId));
    return fila?.fecha ?? null;
  }
}
