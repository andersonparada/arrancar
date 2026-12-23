import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { claseDeReciboDe } from '../../../dominio/cobros/clases-de-recibo.js';
import { etiquetaDe } from '../../../dominio/documento-por-cobrar.js';
import type { CargoPendienteDto, DeudaDelClienteDto } from '../../dto/pago-en-caja.dto.js';
import type { DependenciasDeLeerPagosEnCaja } from '../../apoyo/pagos-en-caja/dependencias-de-pagos-en-caja.js';
import type { DocumentoConSaldo } from '../../puertos/puertos-de-aplicaciones.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

function cargoPendiente({ documento, saldoCentavos }: DocumentoConSaldo, hoy: string): CargoPendienteDto {
  return {
    id: documento.id,
    clase: claseDeReciboDe(documento.origen) === 'cobro' ? 'formal' : 'control',
    documento: etiquetaDe(documento),
    fecha: documento.fechaEmision,
    vencimiento: documento.vencimiento,
    saldo: deCentavos(saldoCentavos),
    vencido: documento.vencimiento !== null && documento.vencimiento < hoy,
  };
}

/**
 * Lo que debe un cliente, con la respuesta mínima para cobrarle: sus cargos con saldo. Se calcula solo con tablas de
 * cartera, sin alcance por caja: si no, la deuda se vería incompleta (§24.8-N).
 */
export class ObtenerDeudaDelCliente extends CasoDeUsoConFuncion<string, DeudaDelClienteDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeLeerPagosEnCaja) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si el cliente no existe. */
  protected async correr(operador: Operador, clienteId: string): Promise<DeudaDelClienteDto> {
    const { lecturas, saldos, reloj } = this.dependencias;
    const clienteNombre = await lecturas.nombreDelCliente(clienteId);
    if (clienteNombre === null) throw new RecursoNoEncontrado('El cliente');
    const documentos = await saldos.documentosDelCliente(clienteId, null);
    const pendientes = documentos.filter(
      ({ documento, saldoCentavos }) => documento.clase === 'cargo' && saldoCentavos > 0,
    );
    const total = pendientes.reduce((suma, { saldoCentavos }) => suma + saldoCentavos, 0);
    const hoy = await reloj.hoy(operador);
    return {
      clienteId,
      clienteNombre,
      saldo: deCentavos(total),
      cargos: pendientes.map((cargo) => cargoPendiente(cargo, hoy)),
    };
  }
}
