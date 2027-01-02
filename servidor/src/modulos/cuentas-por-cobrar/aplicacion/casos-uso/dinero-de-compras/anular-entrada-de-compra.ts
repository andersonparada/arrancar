import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  ReversaDeMovimientoDeCompra,
  ReversaDePagoDeCompra,
} from '../../../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';
import { EntradaDeValoresAnulada } from '../../../dominio/entradas/eventos-de-entradas.js';
import {
  EfectivoGuardadoInsuficiente,
  MesDeSalidaCerrado,
  SalidaDelPagoNoCoincide,
} from '../../../dominio/salidas/errores-de-salidas.js';
import { RECURSO_DE_ENTRADAS, type DependenciasDeCompras } from '../../apoyo/compras/dependencias-de-entradas.js';
import { fechaParaRevertir } from '../../apoyo/compras/fecha-del-dinero.js';
import { motivoRotulado } from '../../apoyo/salidas-de-valores/motivo-rotulado.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

/** Se quitó o corrigió una devolución: su entrada se anula, salvo que ese dinero ya haya salido. */
export class AnularEntradaDeCompra extends CasoDeUsoConFuncion<ReversaDePagoDeCompra, ReversaDeMovimientoDeCompra> {
  readonly requisito = bajandoElDinero(segunLaOperacion('Anular una entrada no pide ninguna función'));

  constructor(private readonly dependencias: DependenciasDeCompras) {
    super(dependencias.guardia);
  }

  /** @throws SalidaDelPagoNoCoincide, MesDeSalidaCerrado, EfectivoGuardadoInsuficiente */
  protected async correr(operador: Operador, pedido: ReversaDePagoDeCompra): Promise<ReversaDeMovimientoDeCompra> {
    const { entradas, dinero, periodos, auditoria, publicadorEventos } = this.dependencias;
    const entrada = await entradas.bloquearVigenteDeCompra(pedido.pagoDeCompraId);
    if (!entrada) throw new SalidaDelPagoNoCoincide();
    const dias = { original: entrada.fecha, reemplazo: pedido.fechaDelReemplazo };
    const { fecha, hoy, causaDeHoy } = await fechaParaRevertir(this.dependencias, operador, dias);
    if (!(await periodos.estadoDe(operador, fecha)).abierta) throw new MesDeSalidaCerrado();
    if (entrada.efectivoCentavos > (await dinero.menorSaldo(fecha, hoy))) throw new EfectivoGuardadoInsuficiente();
    const motivo = motivoRotulado('Anulado desde el Libro de compras', pedido.motivo);
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_ENTRADAS, registroId: entrada.id, accion: 'anular', anterior: entrada, motivo },
    });
    await entradas.marcarAnulada(entrada.id, { fecha, motivo, anuladoPor: operador.usuarioId });
    const { id: entradaId, motivo: _motivo, ...datos } = entrada;
    const anulada = { ...datos, entradaId, empresaId: operador.empresaId, fechaDeAnulacion: fecha };
    await publicadorEventos.publicar([new EntradaDeValoresAnulada(anulada)]);
    return { causaDeHoy, sobranteAjustado: false };
  }
}
