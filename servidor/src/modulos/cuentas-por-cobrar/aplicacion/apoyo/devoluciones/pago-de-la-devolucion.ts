import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { creaMovimiento, type DatosDelPago, type MedioDeDevolucion } from '../../../dominio/medios-de-devolucion.js';
import type { PagoDeDevolucion } from '../../puertos/puertos-de-devoluciones.js';
import type { DependenciasDeDevolver } from './dependencias-de-devoluciones.js';

type OpcionesDelPago = DatosDelPago & { medio: MedioDeDevolucion };

export interface PagoHecho {
  movimientoId: string | null;
  cuentaBancariaId: string | null;
}

/** Saca el dinero por Bancos (cheque o nota de débito) si la empresa lo tiene; lo demás no crea movimiento. */
export class PagoDeLaDevolucion {
  constructor(private readonly dependencias: Pick<DependenciasDeDevolver, 'banco'>) {}

  /** @returns el movimiento de Bancos y su cuenta; nulos si no crea movimiento. */
  async pagar(
    operador: Operador,
    opciones: OpcionesDelPago & { bancosActivo: boolean },
    pago: PagoDeDevolucion,
  ): Promise<PagoHecho> {
    const { banco } = this.dependencias;
    if (!creaMovimiento(opciones.medio, opciones.bancosActivo)) return { movimientoId: null, cuentaBancariaId: null };
    if (opciones.medio === 'cheque') {
      const noNegociable = opciones.noNegociable ?? true;
      const cheque = { ...pago, chequeraId: opciones.chequeraId!, noNegociable };
      const { movimientoId, cuentaBancariaId = null } = await banco.emitirCheque(operador, cheque);
      return { movimientoId, cuentaBancariaId };
    }
    const cuentaBancariaId = opciones.cuentaBancariaId!;
    const nota = { ...pago, cuentaBancariaId, referencia: opciones.referencia ?? null };
    return { movimientoId: (await banco.registrarNota(operador, nota)).movimientoId, cuentaBancariaId };
  }
}
