import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type { ChequeAnulado } from '../../../dominio/decision-de-cheque-anulado.js';
import type { NaturalezaDeDeuda } from '../../../dominio/cheques-de-apertura-anulados.js';
import { naturalezaValida } from '../../../dominio/descarte-de-cheque-anulado.js';
import { ProveedorNoDisponible } from '../../../dominio/errores-de-saldos-iniciales.js';
import { avisoDeNitNulo, numeroDelCargo, tipoDelCargo } from '../../../dominio/reconocer-deuda-de-cheque.js';
import type { DecisionDeChequeDto } from '../../dto/cheques-anulados.dto.js';
import { dtoDeDecision } from '../../dto/dto-de-cheques-anulados.js';
import { bloquearChequePendiente, datosDelCheque, type DependenciasDeLaBandeja } from './dependencias-de-la-bandeja.js';
import { eventoDeDecision } from './eventos-de-la-bandeja.js';

export interface PeticionDeReconocer {
  movimientoId: string;
  proveedorId: string;
  /** Qué es la deuda (P-5); sin valor propuesto. */
  naturaleza: NaturalezaDeDeuda | string;
  /** Por omisión `factura`. */
  tipo?: string | null;
  /** Por omisión «Cheque <n> de apertura». */
  numero?: string | null;
  observaciones?: string | null;
}

/**
 * Reconoce como deuda el cheque de apertura anulado (diseño CP-AP §2.5): crea el cargo del proveedor por el monto del cheque,
 * `registrado` y fuera del Libro de compras, con la fecha del inverso, y guarda la decisión con la naturaleza. No audita
 * (es un alta) y publica `cheque_de_apertura_anulado_decidido`. Avisa, sin bloquear, si el proveedor no tiene NIT y la deuda
 * es de Q30,000 o más.
 */
export class ReconocerDeudaDeChequeAnulado {
  constructor(private readonly dependencias: DependenciasDeLaBandeja) {}

  /**
   * @throws RecursoNoEncontrado, ChequeDeAperturaYaDecidido, ProveedorNoDisponible, DatoDeDecisionInvalido,
   * DeudaSinTipoValido
   */
  async ejecutar(operador: Operador, pedido: PeticionDeReconocer): Promise<DecisionDeChequeDto> {
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { dto, eventos } = await this.reconocer(operador, pedido);
      await publicadorEventos.publicar(eventos);
      return dto;
    });
  }

  private async reconocer(operador: Operador, pedido: PeticionDeReconocer) {
    const naturaleza = naturalezaValida(pedido.naturaleza);
    const cheque = await bloquearChequePendiente(this.dependencias, pedido.movimientoId);
    const proveedor = await this.dependencias.proveedores.datosDe(pedido.proveedorId);
    if (!proveedor) throw new ProveedorNoDisponible();
    const observaciones = pedido.observaciones?.trim() || null;
    const documentoId = await this.crearCargo(operador, pedido, cheque);
    const decision = await this.dependencias.decisiones.agregar(crypto.randomUUID(), {
      ...datosDelCheque(cheque),
      decision: 'reconocida',
      causaDeDescarte: null,
      proveedorId: pedido.proveedorId,
      naturaleza,
      documentoId,
      fecha: cheque.fechaDelInverso,
      medioDePago: null,
      movimientoDePagoId: null,
      moduloDelPago: null,
      documentoDelPagoId: null,
      motivo: observaciones ?? `Deuda reconocida del cheque ${cheque.numeroDeCheque ?? 's/n'} anulado`,
    });
    const avisos = avisoDeNitNulo(cheque.montoCentavos, proveedor.tieneNit);
    const eventos: EventoDominio[] = [eventoDeDecision(operador, decision, cheque)];
    return { dto: dtoDeDecision(decision, cheque, { avisos }), eventos };
  }

  private crearCargo(operador: Operador, pedido: PeticionDeReconocer, cheque: ChequeAnulado) {
    return this.dependencias.cargos.agregar({
      proveedorId: pedido.proveedorId,
      tipo: tipoDelCargo(pedido.tipo),
      numero: numeroDelCargo(pedido.numero, cheque.numeroDeCheque),
      fecha: cheque.fechaDelInverso,
      totalCentavos: cheque.montoCentavos,
      registradoPor: operador.usuarioId,
    });
  }
}
