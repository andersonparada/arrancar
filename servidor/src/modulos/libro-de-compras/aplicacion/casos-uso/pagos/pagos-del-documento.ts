import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import {
  DocumentoConPagos,
  FaltaContestarSiSePago,
  FaltaDecirQuePasoConElDinero,
  QuitePrimeroElPago,
} from '../../../dominio/errores-de-pagos.js';
import { RetencionAbsorbidaRevertida } from '../../../dominio/eventos-de-pago.js';
import type { RespuestaDePago, RespuestaDelDinero } from '../../../dominio/solicitud-de-pago.js';
import type { PagoGuardado, RepositorioDePagos } from '../../puertos/puertos-de-pagos.js';
import type { AnotadorDePagos } from './anotador-de-pagos.js';
import type { QuitadorDePagos } from './quitador-de-pagos.js';

interface Dependencias {
  pagos: RepositorioDePagos;
  anotador: AnotadorDePagos;
  quitador: QuitadorDePagos;
  reloj: Reloj;
  publicadorEventos: PublicadorEventos;
}

export interface DocumentoRecienGuardado {
  documentoId: string;
  destino: string;
  tipo: string;
  documentoAfectadoId: string | null;
  pago: RespuestaDePago | null;
  dinero: RespuestaDelDinero | null;
}

export interface DocumentoPorAnular {
  documentoId: string;
  motivo: string;
  dinero: RespuestaDelDinero | null;
}

/** Lo que el registro, la anulación y la eliminación de un documento hacen con sus pagos, en su misma transacción. */
export class PagosDelDocumento {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws FaltaContestarSiSePago, FaltaDecirQuePasoConElDinero. */
  async alRegistrar(operador: Operador, documento: DocumentoRecienGuardado): Promise<string[]> {
    if (documento.destino !== 'libro-de-compras') return [];
    if (documento.tipo === 'nota_de_credito') return this.alRegistrarNota(operador, documento);
    const pagable = await this.dependencias.pagos.bloquearDocumento(documento.documentoId);
    if (!pagable) return [];
    if (!documento.pago) throw new FaltaContestarSiSePago();
    if (documento.pago.situacion === 'pendiente') return [];
    const peticion = { documentoId: pagable.id, datos: documento.pago };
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
      await anotador.anotar(operador, { ...peticion, sentido: 'devolucion' });
    }
    if (nota.dinero.respuesta === 'nunca_se_pago') await this.quitarTodos(operador, pagable.id, 'Nunca se pagó');
    return [];
  }

  /**
   * Antes de anular: una nota no se anula si de ella depende un pago o una devolución.
   * @returns los pagos vigentes, para resolver el dinero después de anular.
   */
  async antesDeAnular(documentoId: string): Promise<PagoGuardado[]> {
    const { pagos } = this.dependencias;
    if (await pagos.dependeUnPagoDeLaNota(documentoId)) throw new QuitePrimeroElPago();
    return pagos.vigentes(documentoId);
  }

  async despuesDeAnular(operador: Operador, baja: DocumentoPorAnular, vigentes: PagoGuardado[]): Promise<void> {
    if (vigentes.length === 0) return;
    const { dinero, documentoId } = baja;
    if (!dinero) throw new FaltaDecirQuePasoConElDinero();
    if (dinero.respuesta === 'nunca_se_pago') return this.quitarTodos(operador, documentoId, baja.motivo);
    await this.revertirLoAbsorbido(operador, documentoId, vigentes);
    if (dinero.respuesta === 'devuelto') {
      const peticion = { documentoId, datos: dinero.devolucion, sentido: 'devolucion' as const };
      await this.dependencias.anotador.anotar(operador, peticion);
    }
  }

  /** @throws DocumentoConPagos: lo que alguna vez se pagó solo se anula. */
  async antesDeEliminar(documentoId: string): Promise<void> {
    if (await this.dependencias.pagos.tuvoPagos(documentoId)) throw new DocumentoConPagos();
  }

  private async quitarTodos(operador: Operador, documentoId: string, motivo: string): Promise<void> {
    const { pagos, quitador } = this.dependencias;
    for (const pago of await pagos.vigentes(documentoId)) {
      await quitador.quitar(operador, { pago, motivo, accion: 'anular' });
    }
  }

  private async revertirLoAbsorbido(operador: Operador, documentoId: string, vigentes: PagoGuardado[]) {
    const absorbidos = vigentes.filter((p) => p.tratoDeLaRetencion === 'absorbida');
    const documento = absorbidos.length > 0 && (await this.dependencias.pagos.bloquearDocumento(documentoId));
    if (!documento) return;
    const fecha = await this.dependencias.reloj.hoy(operador);
    const eventos = absorbidos.map(
      (pago) =>
        new RetencionAbsorbidaRevertida({
          ...{ pagoId: pago.id, empresaId: operador.empresaId, documentoId, fecha },
          proveedorId: documento.proveedorId,
          montoCentavos: pago.retencionNoPracticada,
        }),
    );
    await this.dependencias.publicadorEventos.publicar(eventos);
  }
}
