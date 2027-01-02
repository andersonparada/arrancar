import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import {
  DocumentoConPagos,
  FaltaContestarSiSePago,
  FaltaDecirQuePasoConElDinero,
  QuitePrimeroElPago,
} from '../../../dominio/errores-de-pagos.js';
import type { RespuestaDePago, RespuestaDelDinero } from '../../../dominio/solicitud-de-pago.js';
import type { PagoGuardado, RepositorioDePagos } from '../../puertos/puertos-de-pagos.js';
import type { AnotadorDePagos } from './anotador-de-pagos.js';
import type { EfectivoDelPago } from './efectivo-del-pago.js';
import type { QuitadorDePagos } from './quitador-de-pagos.js';
import { reversionesDeLoAbsorbido } from './retencion-absorbida.js';

interface Dependencias {
  pagos: RepositorioDePagos;
  anotador: AnotadorDePagos;
  quitador: QuitadorDePagos;
  reloj: Reloj;
  publicadorEventos: PublicadorEventos;
  efectivo: EfectivoDelPago;
}

export interface DocumentoRecienGuardado {
  documentoId: string;
  destino: string;
  tipo: string;
  documentoAfectadoId: string | null;
  pago: RespuestaDePago | null;
  dinero: RespuestaDelDinero | null;
  /** El movimiento del banco lo dejó elegido en la bandeja alguien que puede ver Bancos. */
  movimientoYaElegido?: boolean | undefined;
}

export interface DocumentoPorAnular {
  documentoId: string;
  motivo: string;
  dinero: RespuestaDelDinero | null;
}

/** «Nunca se pagó» cuenta: puede devolver la salida de los pagos que se quitan. */
function moveriaEfectivo(pago?: RespuestaDePago | null, dinero?: RespuestaDelDinero | null): boolean {
  if (pago?.situacion === 'pagada' && pago.forma === 'efectivo') return true;
  if (dinero?.respuesta === 'devuelto') return dinero.devolucion.forma === 'efectivo';
  return dinero?.respuesta === 'nunca_se_pago';
}

/** Lo que el registro, la anulación y la eliminación de un documento hacen con sus pagos, en su misma transacción. */
export class PagosDelDocumento {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * Al empezar el registro o la anulación, antes de que publiquen nada: el candado del dinero si lo que se contestó lo
   * puede mover.
   */
  async tomarTurnoDelDinero(
    operador: Operador,
    { pago, dinero }: { pago?: RespuestaDePago | null; dinero?: RespuestaDelDinero | null },
  ): Promise<void> {
    if (moveriaEfectivo(pago, dinero)) await this.dependencias.efectivo.tomarTurno(operador);
  }

  /** @throws FaltaContestarSiSePago, FaltaDecirQuePasoConElDinero. */
  async alRegistrar(operador: Operador, documento: DocumentoRecienGuardado): Promise<string[]> {
    if (documento.destino !== 'libro-de-compras') return [];
    if (documento.tipo === 'nota_de_credito') return this.alRegistrarNota(operador, documento);
    const pagable = await this.dependencias.pagos.bloquearDocumento(documento.documentoId);
    if (!pagable) return [];
    if (!documento.pago) throw new FaltaContestarSiSePago();
    if (documento.pago.situacion === 'pendiente') return [];
    const { pago: datos, movimientoYaElegido } = documento;
    const peticion = { documentoId: pagable.id, datos, movimientoYaElegido };
    return (await this.dependencias.anotador.anotar(operador, peticion)).avisos;
  }

  /** Si la nota dejó al proveedor debiendo, hay que decir qué pasó con ese dinero. */
  private async alRegistrarNota(operador: Operador, nota: DocumentoRecienGuardado): Promise<string[]> {
    const { pagos, anotador } = this.dependencias;
    const documentoId = nota.documentoAfectadoId;
    const pagable = documentoId ? await pagos.bloquearDocumento(documentoId) : null;
    if (!pagable || pagable.saldo >= 0) return [];
    if (!nota.dinero) throw new FaltaDecirQuePasoConElDinero();
    if (nota.dinero.respuesta === 'devuelto') {
      const { devolucion } = nota.dinero;
      const peticion = { documentoId: pagable.id, datos: devolucion, notaId: nota.documentoId };
      return (await anotador.anotar(operador, { ...peticion, sentido: 'devolucion' })).avisos;
    }
    return nota.dinero.respuesta === 'nunca_se_pago' ? this.quitarTodos(operador, pagable.id, 'Nunca se pagó') : [];
  }

  /**
   * Antes de anular: una nota no se anula si de ella depende un pago o una devolución.
   * @returns los pagos vigentes, para resolver el dinero después de anular.
   */
  async antesDeAnular(documentoId: string): Promise<PagoGuardado[]> {
    await this.exigirNotaSinPagos(documentoId);
    return this.dependencias.pagos.vigentes(documentoId);
  }

  /** @returns lo que pasó con el dinero guardado. */
  async despuesDeAnular(operador: Operador, baja: DocumentoPorAnular, vigentes: PagoGuardado[]): Promise<string[]> {
    if (vigentes.length === 0) return [];
    const { dinero, documentoId } = baja;
    if (!dinero) throw new FaltaDecirQuePasoConElDinero();
    if (dinero.respuesta === 'nunca_se_pago') return this.quitarTodos(operador, documentoId, baja.motivo);
    await this.revertirLoAbsorbido(operador, documentoId, vigentes);
    if (dinero.respuesta === 'devuelto') {
      const peticion = { documentoId, datos: dinero.devolucion, sentido: 'devolucion' as const };
      return (await this.dependencias.anotador.anotar(operador, peticion)).avisos;
    }
    return [];
  }

  /** @throws DocumentoConPagos, QuitePrimeroElPago: lo pagado solo se anula y la nota descontada no se borra. */
  async antesDeEliminar(documentoId: string): Promise<void> {
    await this.exigirNotaSinPagos(documentoId);
    if (await this.dependencias.pagos.tuvoPagos(documentoId)) throw new DocumentoConPagos();
  }

  /** La factura de la nota se bloquea antes de mirar: un pago a la vez no descuenta la nota que se está anulando. */
  private async exigirNotaSinPagos(documentoId: string): Promise<void> {
    const { pagos } = this.dependencias;
    await pagos.bloquearFacturaDeLaNota(documentoId);
    if (await pagos.dependeUnPagoDeLaNota(documentoId)) throw new QuitePrimeroElPago();
  }

  private async quitarTodos(operador: Operador, documentoId: string, motivo: string): Promise<string[]> {
    const { pagos, quitador } = this.dependencias;
    const avisos: string[] = [];
    for (const pago of await pagos.vigentes(documentoId)) {
      avisos.push(...(await quitador.quitar(operador, { pago, motivo, accion: 'anular' })).avisos);
    }
    return avisos;
  }

  private async revertirLoAbsorbido(operador: Operador, documentoId: string, vigentes: PagoGuardado[]) {
    const documento = await this.dependencias.pagos.bloquearDocumento(documentoId);
    if (!documento) return;
    const fecha = await this.dependencias.reloj.hoy(operador);
    const eventos = reversionesDeLoAbsorbido(operador, { documento, pagos: vigentes, fecha });
    await this.dependencias.publicadorEventos.publicar(eventos);
  }
}
