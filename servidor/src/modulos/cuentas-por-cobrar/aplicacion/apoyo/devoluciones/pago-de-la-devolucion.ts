import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { creaMovimiento, type DatosDelPago, type MedioDeDevolucion } from '../../../dominio/medios-de-devolucion.js';
import type { PagoDeDevolucion } from '../../puertos/puertos-de-devoluciones.js';
import type { DependenciasDeDevolver } from './dependencias-de-devoluciones.js';

type OpcionesDelPago = DatosDelPago & { medio: MedioDeDevolucion };

/** Saca el dinero por Bancos (cheque o nota de débito) si la empresa lo tiene; lo demás no crea movimiento. */
export class PagoDeLaDevolucion {
  constructor(private readonly dependencias: Pick<DependenciasDeDevolver, 'banco'>) {}

  async pagar(
    operador: Operador,
    opciones: OpcionesDelPago & { bancosActivo: boolean },
    pago: PagoDeDevolucion,
  ): Promise<string | null> {
    const { banco } = this.dependencias;
    if (!creaMovimiento(opciones.medio, opciones.bancosActivo)) return null;
    if (opciones.medio === 'cheque') {
      const noNegociable = opciones.noNegociable ?? true;
      const cheque = { ...pago, chequeraId: opciones.chequeraId!, noNegociable };
      return (await banco.emitirCheque(operador, cheque)).movimientoId;
    }
    const nota = { ...pago, cuentaBancariaId: opciones.cuentaBancariaId!, referencia: opciones.referencia ?? null };
    return (await banco.registrarNota(operador, nota)).movimientoId;
  }
}
