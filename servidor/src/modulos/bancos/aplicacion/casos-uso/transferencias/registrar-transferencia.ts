import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AvisoDeBancos } from '../../../../core/contratos/bancos.contratos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CuentaBancariaInactiva } from '../../../dominio/errores.js';
import { Movimiento } from '../../../dominio/movimiento.js';
import { Transferencia } from '../../../dominio/transferencia.js';
import { AvisoDeLimiteDeTarjeta } from '../../aviso-de-limite-de-tarjeta.js';
import { ConceptosDeTransferencia, type ConceptosDeLasNotas } from '../../conceptos-de-transferencia.js';
import { CLAVE_DE_TRANSFERENCIAS } from '../../numeracion-de-comprobantes.js';
import type {
  SolicitudDeTransferencia,
  TransferenciaDto,
  TransferenciaRegistradaDto,
} from '../../dto/transferencia.dto.js';
import type { DependenciasDeTransferencias } from './dependencias-de-transferencias.js';

/** Lo que cambia entre las dos notas de una transferencia. */
interface DatosPropiosDeLaNota {
  tipo: 'debito' | 'credito';
  conceptoId: string;
  cuentaBancariaId: string;
  beneficiario: string;
}

interface NotasDeLaTransferencia {
  debito: Movimiento;
  credito: Movimiento;
}

/** Registra, en una sola operación, un débito en la cuenta de origen y un crédito en la de destino. */
export class RegistrarTransferencia {
  private readonly conceptos: ConceptosDeTransferencia;

  constructor(private readonly dependencias: DependenciasDeTransferencias) {
    this.conceptos = new ConceptosDeTransferencia(dependencias);
  }

  /**
   * @throws TransferenciaALaMismaCuenta si origen y destino son la misma cuenta; MontoInvalido si el monto no es mayor que cero.
   * @throws CuentaBancariaInactiva si alguna de las dos cuentas está inactiva.
   * @throws TransferenciaEntreTarjetas o ConceptoDeTransferenciaNoAplica si las cuentas y el concepto no van juntos (§4.5).
   * @throws RequiereAprobacion si la transferencia pide aprobación (`bancos.aprobaciones.*`): se envía como solicitud.
   * @throws SaldoInicialNoEsElPrimero, MovimientoAntesDelSaldoInicial o SaldoInsuficiente (del origen).
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeTransferencia): Promise<TransferenciaRegistradaDto> {
    const { unidadDeTrabajo, repositorio, repositorioMovimientos, consultas, correlativos } = this.dependencias;
    const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { desdeSolicitud, ...datos } = solicitud;
      const transferencia = Transferencia.crear(empresaId, datos);
      await this.exigirCuentasActivas(solicitud);
      if (!desdeSolicitud) await this.exigirSinAprobacion(operador, solicitud);
      const conceptos = await this.conceptos.resolver(operador, solicitud);
      transferencia.fijarConcepto(conceptos.deLaTransferencia);
      const notas = await this.crearNotas(empresaId, { transferenciaId: transferencia.id.valor, conceptos }, solicitud);
      await this.revisarReglas(operador, solicitud, notas);
      const avisos = await this.avisosDelLimite(solicitud, conceptos);
      transferencia.numerar(await correlativos.siguiente(CLAVE_DE_TRANSFERENCIAS, solicitud.fecha));
      await repositorio.agregar(transferencia);
      await repositorioMovimientos.agregar(notas.debito);
      await repositorioMovimientos.agregar(notas.credito);
      const registrada = await consultas.obtener(transferencia.id.valor);
      await this.publicar(operador, registrada);
      return avisos.length > 0 ? { ...registrada, avisos } : registrada;
    });
  }

  private async publicar(operador: Operador, transferencia: TransferenciaDto): Promise<void> {
    const { consultasMovimientos, eventos } = this.dependencias;
    const origen = await consultasMovimientos.obtener(transferencia.movimientoOrigenId);
    const destino = await consultasMovimientos.obtener(transferencia.movimientoDestinoId);
    await eventos.transferenciaRegistrada(operador, { transferencia, origen, destino });
  }

  /** Un adelanto de efectivo carga la tarjeta: avisa (sin bloquear) si pasa su límite de crédito. */
  private async avisosDelLimite(
    solicitud: SolicitudDeTransferencia,
    { cargaLaTarjeta }: ConceptosDeLasNotas,
  ): Promise<AvisoDeBancos[]> {
    if (!cargaLaTarjeta) return [];
    const { cuentaOrigenId: cuentaBancariaId, fecha, monto } = solicitud;
    return new AvisoDeLimiteDeTarjeta(this.dependencias.consultasMovimientos).avisos({
      cuentaBancariaId,
      fecha,
      monto,
    });
  }

  private exigirSinAprobacion(operador: Operador, solicitud: SolicitudDeTransferencia): Promise<void> {
    const { fecha, monto, cuentaDestinoId } = solicitud;
    return this.dependencias.aprobaciones.exigirQueNoPida(operador, {
      tipo: 'transferencia',
      pideElConcepto: true,
      beneficiario: null,
      cuentaDestinoId,
      fecha,
      monto,
    });
  }

  private async exigirCuentasActivas(solicitud: SolicitudDeTransferencia): Promise<void> {
    const { consultasMovimientos } = this.dependencias;
    const [origenActiva, destinoActiva] = await Promise.all([
      consultasMovimientos.cuentaEstaActiva(solicitud.cuentaOrigenId),
      consultasMovimientos.cuentaEstaActiva(solicitud.cuentaDestinoId),
    ]);
    if (!origenActiva || !destinoActiva) throw new CuentaBancariaInactiva();
  }

  private async crearNotas(
    empresaId: Identificador<'Empresa'>,
    { transferenciaId, conceptos }: { transferenciaId: string; conceptos: ConceptosDeLasNotas },
    solicitud: SolicitudDeTransferencia,
  ): Promise<NotasDeLaTransferencia> {
    const { nombreOrigen, nombreDestino } = await this.nombresDeLasCuentas(solicitud);
    const comunes = this.datosComunes(solicitud);
    const nota = (propios: DatosPropiosDeLaNota) =>
      Movimiento.crear(empresaId, { ...comunes, ...propios }, { transferenciaId });
    return {
      debito: nota({
        tipo: 'debito',
        conceptoId: conceptos.debito,
        cuentaBancariaId: solicitud.cuentaOrigenId,
        beneficiario: `Transferencia a ${nombreDestino}`,
      }),
      credito: nota({
        tipo: 'credito',
        conceptoId: conceptos.credito,
        cuentaBancariaId: solicitud.cuentaDestinoId,
        beneficiario: `Transferencia desde ${nombreOrigen}`,
      }),
    };
  }

  private datosComunes(solicitud: SolicitudDeTransferencia) {
    return {
      fecha: solicitud.fecha,
      monto: solicitud.monto,
      saldoInicial: false,
      referencia: solicitud.referencia,
      observaciones: solicitud.observaciones,
    };
  }

  private async nombresDeLasCuentas(
    solicitud: SolicitudDeTransferencia,
  ): Promise<{ nombreOrigen: string; nombreDestino: string }> {
    const { consultasCuentasBancarias } = this.dependencias;
    const [nombreOrigen, nombreDestino] = await Promise.all([
      consultasCuentasBancarias.nombreDe(solicitud.cuentaOrigenId),
      consultasCuentasBancarias.nombreDe(solicitud.cuentaDestinoId),
    ]);
    return { nombreOrigen, nombreDestino };
  }

  private async revisarReglas(
    operador: Operador,
    solicitud: SolicitudDeTransferencia,
    { debito, credito }: NotasDeLaTransferencia,
  ): Promise<void> {
    const { reglas } = this.dependencias;
    const queda = { fecha: solicitud.fecha, saldoInicial: false };
    const fechas = [solicitud.fecha];
    await reglas.revisar(operador, {
      cuentaBancariaId: solicitud.cuentaOrigenId,
      queda,
      fechas,
      diferencia: debito.efectoEnCentavos,
    });
    await reglas.revisar(operador, {
      cuentaBancariaId: solicitud.cuentaDestinoId,
      queda,
      fechas,
      diferencia: credito.efectoEnCentavos,
    });
  }
}
