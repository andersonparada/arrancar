import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { etiquetaDe, type DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { alertaDeNotaConCarteraApagada, avisoDeDineroLiberado } from '../../../dominio/avisos.js';
import { CargoConMovimientos, CargoIngresadoConMovimientos, CargoRegularizado } from '../../../dominio/errores.js';
import { CobroDeCompensacion } from '../../../dominio/compensaciones/errores.js';
import { datosDeDocumentoDto } from '../../dto/documento-por-cobrar.dto.js';
import type {
  FuncionesDeLaCartera,
  MovimientosDeDocumentos,
  RepositorioDeDocumentos,
  TrasladosDeDeuda,
} from '../../puertos/puertos-de-documentos.js';
import type { LiberadorDelCargo } from '../../apoyo/avisos/liberador-del-cargo.js';
import { DESTINO_PROPIO } from '../../apoyo/avisos/destino-propio.js';
import { CasoDeUsoConFuncion, segunLaOperacion, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  documentos: RepositorioDeDocumentos;
  movimientos: MovimientosDeDocumentos;
  traslados: Pick<TrasladosDeDeuda, 'sustituyeCargos'>;
  liberador: LiberadorDelCargo;
  funciones: FuncionesDeLaCartera;
  auditoria: Auditoria;
}

/** Lo que trae el aviso `libro-de-ventas.documento_por_anular`. */
export interface AvisoDeAnulacion {
  /** El id del documento en Libro de ventas. */
  documentoId: string;
  destino: string | null;
  motivo: string;
  /** Lo que la cartera contesta a quien anula. */
  resultado?: { avisos: string[]; quedoDineroAFavor: boolean };
}

const LARGO_MAXIMO_DEL_MOTIVO = 300;

/**
 * Responde al aviso `libro-de-ventas.documento_por_anular`, que llega dentro de la transacción de Libro de ventas antes
 * de que anule nada (§8.8 de cartera). Es idempotente: sin documento aquí, o ya anulado, no hace nada. Un cargo con
 * cobros, notas aplicadas o castigos vigentes lo rechaza (y un abono con devoluciones vigentes también); un abono
 * suelta sus aplicaciones y los cargos vuelven a deber. Un cargo venido de «Clientes sin auxiliar» suelta además lo
 * cobrado y las notas, que quedan a favor del cliente. Lo anula y lo audita con el documento como estaba, en la misma
 * transacción.
 */
export class AnularPorAviso extends CasoDeUsoConFuncion<AvisoDeAnulacion, void> {
  readonly requisito = segunLaOperacion(
    'Atiende el aviso del dueño del dato con las funciones apagadas (S-21), pero puede mover saldos de la cartera: toma el candado compartido',
  );

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /**
   * @throws CargoConMovimientos si el cargo tiene cobros, notas aplicadas o castigos vigentes, o el abono, devoluciones;
   *   en lo ingresado desde «sin auxiliar», solo por retenciones descontadas, castigo o diferencia perdonada aparte.
   */
  protected async correr(operador: Operador, aviso: AvisoDeAnulacion): Promise<void> {
    if (aviso.destino !== DESTINO_PROPIO) return Promise.resolve();
    return this.anular(operador, aviso);
  }

  private async anular(operador: Operador, aviso: AvisoDeAnulacion): Promise<void> {
    const { documentos, liberador } = this.dependencias;
    const motivo = aviso.motivo.trim().slice(0, LARGO_MAXIMO_DEL_MOTIVO) || 'Anulado en Libro de ventas';
    await liberador.bloquearCobros(aviso.documentoId);
    const liberados = new Map<string, number>();
    for (const documento of await documentos.buscarTodosPorDocumentoDeLibro(aviso.documentoId)) {
      if (documento.estado !== 'vigente') continue;
      const centavos = await this.anularUno(operador, documento, motivo);
      liberados.set(documento.clienteId, (liberados.get(documento.clienteId) ?? 0) + centavos);
    }
    await this.avisarLoLiberado(liberados, aviso);
  }

  /** @returns lo que quedó libre a favor del cliente, en centavos. */
  private async anularUno(operador: Operador, documento: DocumentoPorCobrar, motivo: string): Promise<number> {
    const { documentos, movimientos, auditoria } = this.dependencias;
    if (await this.dependencias.traslados.sustituyeCargos(documento.id)) {
      throw new CargoRegularizado(etiquetaDe(documento));
    }
    const liberado = await this.soltarLoCobrado(operador, documento, motivo);
    await this.exigirSinCompensacion(documento);
    if (await movimientos.tieneMovimientosVigentes(documento)) throw errorDeMovimientos(documento);
    if (documento.clase === 'abono') await movimientos.soltarAplicacionesDelAbono(documento.id);
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.documentos',
      registroId: documento.id,
      accion: 'anular',
      anterior: datosDeDocumentoDto(documento),
      motivo,
    });
    await documentos.anular(documento.id, { anuladoPor: operador.usuarioId, motivo });
    return liberado;
  }

  /** Lo compensado se deshace desde Compensaciones, y el rechazo lo dice. */
  private async exigirSinCompensacion({ id, clase }: DocumentoPorCobrar): Promise<void> {
    if (clase !== 'cargo') return;
    const numero = await this.dependencias.movimientos.compensacionDelCargo(id);
    if (numero !== null) throw new CobroDeCompensacion(numero);
  }

  /** Lo que se ingresó desde «Clientes sin auxiliar» y ya se cobró queda como saldo a favor (§24.10-L6). */
  private async soltarLoCobrado(operador: Operador, cargo: DocumentoPorCobrar, motivo: string): Promise<number> {
    if (cargo.origen !== 'sin_auxiliar' || cargo.clase !== 'cargo') return 0;
    return this.dependencias.liberador.liberar(operador, { cargo, motivo });
  }

  /** Lo dice a quien anula; con la cartera apagada, la alerta de que hay saldo a favor sin atender (§24.8-A). */
  private async avisarLoLiberado(liberados: Map<string, number>, { resultado }: AvisoDeAnulacion): Promise<void> {
    if (!resultado) return;
    for (const [clienteId, centavos] of liberados) {
      if (centavos === 0) continue;
      if (await this.dependencias.funciones.carteraEncendida()) {
        const cliente = (await this.dependencias.liberador.nombreDelCliente(clienteId)) ?? 'el cliente';
        resultado.avisos.push(avisoDeDineroLiberado(centavos, cliente));
        resultado.quedoDineroAFavor = true;
      } else {
        resultado.avisos.push(alertaDeNotaConCarteraApagada('abono'));
      }
    }
  }
}

const errorDeMovimientos = (documento: DocumentoPorCobrar): CargoConMovimientos =>
  documento.origen === 'sin_auxiliar' && documento.clase === 'cargo'
    ? new CargoIngresadoConMovimientos(etiquetaDe(documento))
    : new CargoConMovimientos(etiquetaDe(documento));
