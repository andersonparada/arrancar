import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { emitidoEn } from '../../../dominio/documento-por-certificar.js';
import {
  esDeDebito,
  exigirDebitoATiempo,
  NoSePuedeEmitirOtraNota,
  sePuedeEmitirOtra,
} from '../../../dominio/nota-rechazada-por-la-sat.js';
import {
  RECURSOS_DE_LAS_NOTAS,
  type DependenciasDeNotasRechazadas,
} from '../../apoyo/notas-rechazadas/dependencias.js';
import { hechosDe } from '../../apoyo/notas-rechazadas/hechos.js';
import { tomarNotaRechazada, type PedidoSobreNotaRechazada } from '../../apoyo/notas-rechazadas/tomar.js';
import { ensayarEnElLibro } from '../../apoyo/ensayo-en-el-libro.js';
import { CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';
import type { NotaRechazadaGuardada, NotaEnElLibro } from '../../puertos/puertos-de-notas-rechazadas.js';

/** «Emitir otra nota»: la misma, con la fecha de hoy. No vuelve a mover la cartera ni el inventario. */
export class EmitirOtraNota extends CasoDeUsoConFuncion<PedidoSobreNotaRechazada, void> {
  readonly requisito = segunLaOperacion('Vuelve a pedir una nota de una venta ya hecha.');

  constructor(private readonly dependencias: DependenciasDeNotasRechazadas) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado, NoSePuedeEmitirOtraNota y las del Libro de ventas y de pedir una emisión. */
  protected async correr(operador: Operador, pedido: PedidoSobreNotaRechazada): Promise<void> {
    const { nota } = await tomarNotaRechazada(this.dependencias, operador, pedido);
    if (!sePuedeEmitirOtra(hechosDe(nota))) {
      throw new NoSePuedeEmitirOtraNota('Ahora no se puede emitir otra: vuelva a cargar la venta.');
    }
    const hoy = await this.dependencias.reloj.hoy(operador);
    const enElLibro = await this.dependencias.lecturas.enElLibro(nota.documentoDeLibroId);
    if (esDeDebito(nota.tipoDte)) exigirDebitoATiempo(enElLibro.fechaDeLaFactura, hoy);
    else await this.ensayar(operador, { nota, enElLibro, hoy });
    await this.pedir(operador, nota, hoy);
  }

  /** Que el Libro no la vaya a rechazar cuando ya esté certificada. */
  private async ensayar(
    operador: Operador,
    { nota, enElLibro, hoy }: { nota: NotaRechazadaGuardada; enElLibro: NotaEnElLibro; hoy: string },
  ): Promise<void> {
    const { unidadDeTrabajo, libro } = this.dependencias;
    const { clienteId, facturaId, receptor, lineas } = enElLibro;
    await ensayarEnElLibro(unidadDeTrabajo, (numeracion) =>
      libro.registrarNota(operador, {
        ...{ tipoDte: nota.tipoDte as 'NCRE' | 'NABN', ...numeracion, fechaEmision: hoy, clienteId, receptor },
        ...{ documentoDeLaFacturaId: facturaId, ivaDelDteCentavos: null, lineas, reemplazaNotaRechazada: true },
      }),
    );
  }

  private async pedir(operador: Operador, nota: NotaRechazadaGuardada, hoy: string): Promise<void> {
    const { ordenes, ajustes, ahora, rechazadas, auditoria } = this.dependencias;
    const recurso = RECURSOS_DE_LAS_NOTAS[nota.origen];
    const { solicitudId } = await ordenes.emitirDeNuevo(operador, {
      ...{ recurso, documentoId: nota.origenId, solicitudId: nota.solicitudId, emitidoEn: emitidoEn(hoy, ahora()) },
      topeDeConsumidorFinalCentavos: await ajustes.topeDeConsumidorFinalCentavos(operador),
      notaAConsumidorFinal: await ajustes.notasAConsumidorFinal(operador),
    });
    await rechazadas.anotar(nota.id, { nuevaSolicitudId: solicitudId, errorDeLaNueva: null });
    await auditoria.registrar({
      ...{ recurso, registroId: nota.origenId, accion: 'confirmar', anterior: nota },
      motivo: 'Se pide otra nota en lugar de la que la SAT rechazó.',
    });
  }
}
