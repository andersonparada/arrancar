import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { BandejaDeChequesAnuladosDto, PagoSustitutoPosibleDto } from '../../dto/cheques-anulados.dto.js';
import { dtoDeChequePendiente, dtoDeDecision, dtoDePagoSustituto } from '../../dto/dto-de-cheques-anulados.js';
import { inicioDeOperaciones, type DependenciasDeLaBandeja } from './dependencias-de-la-bandeja.js';

export type EstadoDeLaBandeja = 'pendientes' | 'decididos';

type DependenciasDeConsultar = Pick<
  DependenciasDeLaBandeja,
  'unidadDeTrabajo' | 'bancos' | 'decisiones' | 'proveedores' | 'cargaInicial'
>;

/**
 * La bandeja de cheques de apertura anulados (diseño CP-AP §2.5): los pendientes (anulados sin decisión vigente) o las
 * decisiones vigentes. Solo lee.
 */
export class ListarChequesAnulados {
  constructor(private readonly dependencias: DependenciasDeConsultar) {}

  ejecutar(operador: Operador, estado: EstadoDeLaBandeja): Promise<BandejaDeChequesAnuladosDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () =>
      estado === 'pendientes'
        ? { pendientes: await this.pendientes(), decididas: [] }
        : { pendientes: [], decididas: await this.decididas() },
    );
  }

  private async pendientes() {
    return (await this.dependencias.bancos.pendientes()).map(dtoDeChequePendiente);
  }

  private async decididas() {
    const { bancos, decisiones, proveedores } = this.dependencias;
    const vigentes = await decisiones.vigentes();
    const cheques = await bancos.cheques(vigentes.map(({ movimientoId }) => movimientoId));
    const nombres = await proveedores.nombres(
      vigentes.flatMap(({ proveedorId }) => (proveedorId ? [proveedorId] : [])),
    );
    return vigentes.flatMap((decision) => {
      const cheque = cheques.get(decision.movimientoId);
      const proveedorNombre = decision.proveedorId ? (nombres.get(decision.proveedorId) ?? null) : null;
      return cheque ? [dtoDeDecision(decision, cheque, { proveedorNombre })] : [];
    });
  }
}

/** Los débitos de Bancos que pudieron pagar la deuda de un cheque anulado pendiente, los del mismo beneficiario primero. */
export class ListarPagosSustitutos {
  constructor(private readonly dependencias: DependenciasDeConsultar) {}

  ejecutar(operador: Operador, movimientoId: string): Promise<PagoSustitutoPosibleDto[]> {
    const { unidadDeTrabajo, bancos, cargaInicial } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!(await bancos.cheques([movimientoId])).has(movimientoId))
        throw new RecursoNoEncontrado('El cheque de apertura anulado');
      const posibles = await bancos.pagosSustitutosPosibles(
        movimientoId,
        await inicioDeOperaciones(cargaInicial, operador),
      );
      return posibles.map(dtoDePagoSustituto);
    });
  }
}
