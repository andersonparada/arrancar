import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDelPago } from '../../../dominio/devolucion.js';
import type { PagoDeDevolucion } from '../../puertos/puertos-de-devoluciones.js';
import type { DependenciasDeDevolver } from './dependencias-de-devoluciones.js';

interface OpcionesDelPago extends DatosDelPago {
  referencia?: string | undefined;
  noNegociable?: boolean | undefined;
}

/** Saca el dinero por Bancos (cheque o nota de débito); sin medio (cuenta sin Bancos) no hay movimiento. */
export class PagoDeLaDevolucion {
  constructor(private readonly dependencias: Pick<DependenciasDeDevolver, 'banco'>) {}

  async pagar(operador: Operador, opciones: OpcionesDelPago, pago: PagoDeDevolucion): Promise<string | null> {
    const { banco } = this.dependencias;
    if (opciones.medio === undefined) return null;
    if (opciones.medio === 'cheque') {
      const noNegociable = opciones.noNegociable ?? true;
      const cheque = { ...pago, chequeraId: opciones.chequeraId!, noNegociable };
      return (await banco.emitirCheque(operador, cheque)).movimientoId;
    }
    const nota = { ...pago, cuentaBancariaId: opciones.cuentaBancariaId!, referencia: opciones.referencia ?? null };
    return (await banco.registrarNota(operador, nota)).movimientoId;
  }
}
