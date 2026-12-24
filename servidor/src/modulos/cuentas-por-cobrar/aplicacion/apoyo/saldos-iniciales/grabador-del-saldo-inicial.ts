import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DteDeAnticipoRepetido } from '../../../dominio/cobros/errores-de-anticipos.js';
import { etiquetaDe } from '../../../dominio/documento-por-cobrar.js';
import { SaldoInicialRepetido } from '../../../dominio/saldos-iniciales/errores.js';
import {
  esSaldoAFavor,
  prepararSaldoInicial,
  type DocumentoInicial,
  type SaldoAFavorInicial,
  type SaldoInicialPreparado,
  type SolicitudDeSaldoInicial,
} from '../../../dominio/saldos-iniciales/saldo-inicial.js';
import { proponerVencimiento } from '../../../dominio/vencimiento.js';
import { avisosDelAnticipoInicial } from './avisos-del-anticipo-inicial.js';
import {
  CORRELATIVO_DE_COBROS_INTERNOS,
  type DependenciasDeSaldosIniciales,
} from './dependencias-de-saldos-iniciales.js';

export interface SaldoGuardado {
  id: string;
  /** Lo que conviene saber y no impide cargar (anticipos). */
  avisos: string[];
}

/** Valida y guarda un saldo inicial; lo comparten cargar y corregir. Corre dentro de la transacción de quien lo llama. */
export class GrabadorDelSaldoInicial {
  constructor(private readonly dependencias: DependenciasDeSaldosIniciales) {}

  /**
   * @returns el id de lo guardado y sus avisos.
   * @throws RecursoNoEncontrado si el cliente no existe; SaldoInicialRepetido, DteDeAnticipoRepetido y los del dominio.
   */
  async guardar(operador: Operador, solicitud: SolicitudDeSaldoInicial, fechaDeInicio: string): Promise<SaldoGuardado> {
    const saldo: SaldoInicialPreparado = prepararSaldoInicial(solicitud, fechaDeInicio);
    if (!(await this.dependencias.condiciones.existeElCliente(saldo.clienteId))) {
      throw new RecursoNoEncontrado('El cliente');
    }
    if (esSaldoAFavor(saldo)) return this.guardarSaldoAFavor(operador, saldo);
    return { id: await this.guardarDocumento(operador, saldo), avisos: [] };
  }

  private async guardarSaldoAFavor(operador: Operador, saldo: SaldoAFavorInicial): Promise<SaldoGuardado> {
    const { correlativos, saldosIniciales, cobros, entorno } = this.dependencias;
    const { anticipo, fechaEmision: fecha } = saldo;
    if (anticipo?.dte && (await cobros.dteDeAnticipoUsado(anticipo.dte.autorizacionFel))) {
      throw new DteDeAnticipoRepetido();
    }
    const id = crypto.randomUUID();
    const numero = await correlativos.siguiente(CORRELATIVO_DE_COBROS_INTERNOS, fecha);
    await saldosIniciales.agregarSaldoAFavor({ ...saldo, id, numero });
    return { id, avisos: await avisosDelAnticipoInicial(entorno, operador, { anticipo, fecha }) };
  }

  private async guardarDocumento(operador: Operador, documento: DocumentoInicial): Promise<string> {
    const { saldosIniciales } = this.dependencias;
    if (await saldosIniciales.existeDocumento(documento)) throw new SaldoInicialRepetido(etiquetaDe(documento));
    const vencimiento = await this.vencimientoDe(operador, documento);
    return saldosIniciales.agregarDocumento({ ...documento, vencimiento });
  }

  /** Un cargo sin vencimiento recibe el del cliente (o el plazo por omisión), contado desde la emisión. */
  private async vencimientoDe(operador: Operador, documento: DocumentoInicial): Promise<string | null> {
    if (documento.clase === 'abono' || documento.vencimiento !== null) return documento.vencimiento;
    const { condiciones, plazo } = this.dependencias;
    const { diasDeCredito } = await condiciones.de(documento.clienteId);
    return proponerVencimiento({
      fechaEmision: documento.fechaEmision,
      diasDeCredito,
      mesesPorOmision: await plazo.meses(operador),
    });
  }
}
