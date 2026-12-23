import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { etiquetaDe, type DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { CargoConMovimientos, CargoRegularizado } from '../../../dominio/errores.js';
import { datosDeDocumentoDto } from '../../dto/documento-por-cobrar.dto.js';
import type {
  MovimientosDeDocumentos,
  RepositorioDeDocumentos,
  TrasladosDeDeuda,
} from '../../puertos/puertos-de-documentos.js';
import { DESTINO_PROPIO } from '../../apoyo/avisos/destino-propio.js';
import { CasoDeUsoConFuncion, segunLaOperacion, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  documentos: RepositorioDeDocumentos;
  movimientos: MovimientosDeDocumentos;
  traslados: Pick<TrasladosDeDeuda, 'sustituyeCargos'>;
  auditoria: Auditoria;
}

/** Lo que trae el aviso `libro-de-ventas.documento_por_anular`. */
export interface AvisoDeAnulacion {
  /** El id del documento en Libro de ventas. */
  documentoId: string;
  destino: string | null;
  motivo: string;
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

  /** @throws CargoConMovimientos si el cargo tiene cobros, notas aplicadas o castigos vigentes, o el abono, devoluciones. */
  protected async correr(operador: Operador, aviso: AvisoDeAnulacion): Promise<void> {
    if (aviso.destino !== DESTINO_PROPIO) return Promise.resolve();
    return this.anular(operador, aviso);
  }

  private async anular(operador: Operador, aviso: AvisoDeAnulacion): Promise<void> {
    const motivo = aviso.motivo.trim().slice(0, LARGO_MAXIMO_DEL_MOTIVO) || 'Anulado en Libro de ventas';
    const deEseDocumento = await this.dependencias.documentos.buscarTodosPorDocumentoDeLibro(aviso.documentoId);
    for (const documento of deEseDocumento) {
      if (documento.estado === 'vigente') await this.anularUno(operador, documento, motivo);
    }
  }

  private async anularUno(operador: Operador, documento: DocumentoPorCobrar, motivo: string): Promise<void> {
    const { documentos, movimientos, auditoria } = this.dependencias;
    if (await this.dependencias.traslados.sustituyeCargos(documento.id)) {
      throw new CargoRegularizado(etiquetaDe(documento));
    }
    await this.soltarLoCobrado(documento);
    if (await movimientos.tieneMovimientosVigentes(documento)) throw new CargoConMovimientos(etiquetaDe(documento));
    if (documento.clase === 'abono') await movimientos.soltarAplicacionesDelAbono(documento.id);
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.documentos',
      registroId: documento.id,
      accion: 'anular',
      anterior: datosDeDocumentoDto(documento),
      motivo,
    });
    await documentos.anular(documento.id, { anuladoPor: operador.usuarioId, motivo });
  }

  /** Lo que se ingresó desde «Clientes sin auxiliar» y ya se cobró queda como saldo a favor (§24.10-L6). */
  private async soltarLoCobrado({ id, clase, origen }: DocumentoPorCobrar): Promise<void> {
    if (origen === 'sin_auxiliar' && clase === 'cargo') {
      await this.dependencias.movimientos.soltarAplicacionesDelCargo(id);
    }
  }
}
