import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { BajaYaDeshecha } from '../../../dominio/errores-de-ligas.js';
import { BajaPorFacturarDeshecha } from '../../../dominio/eventos-por-facturar.js';
import { AnularDocumento, motivoValido } from '../movimientos/anular-documento.js';
import type { BajaGuardada } from '../../puertos/ligas-por-facturar.js';
import { tomarEntrada } from '../entradas-por-facturar/apoyo.js';
import { datosDeLaBaja } from './asentar-la-baja.js';
import { exigirDeLaMap, exigirMesAbierto, saldosDe } from './apoyo.js';
import { RECURSO_DE_BAJAS, type DependenciasDeLigas } from './dependencias.js';

export interface PedidoDeDeshacerBaja {
  bajaId: string;
  motivo: string;
}

export class DeshacerBaja {
  constructor(private readonly dependencias: DependenciasDeLigas) {}

  /**
   * La mercadería vuelve a estar por facturar; la rebaja de una bonificación se anula.
   * @throws BajaYaDeshecha, MesCerrado, ExistenciaNegativa, RecursoNoEncontrado.
   */
  async ejecutar(operador: Operador, pedido: PedidoDeDeshacerBaja): Promise<void> {
    const motivo = motivoValido(pedido.motivo);
    const { unidadDeTrabajo, bajas } = this.dependencias;
    await unidadDeTrabajo.ejecutar(operador, async () => {
      const { baja, entradaId } = await this.leer(pedido.bajaId);
      const entrada = await tomarEntrada(this.dependencias, entradaId);
      await exigirMesAbierto(this.dependencias, operador, baja.fecha);
      const saldos = await saldosDe(this.dependencias, [entradaId]);
      const { articuloId } = exigirDeLaMap(saldos, baja.movimientoId, 'La entrada');
      await this.anularRebaja(operador, baja, motivo);
      await bajas.deshacer(baja.id, { motivo, usuarioId: operador.usuarioId, ahora: new Date() });
      const hecho = { baja, entradaId, proveedorId: entrada.proveedorId!, articuloId };
      await this.avisar(operador, hecho, motivo);
    });
  }

  private async avisar(operador: Operador, hecho: Parameters<typeof datosDeLaBaja>[1], motivo: string): Promise<void> {
    const { publicadorEventos, auditoria, ligas } = this.dependencias;
    const datos = datosDeLaBaja(operador, hecho, { enBodega: 0, yaSalido: 0, ajuste: null });
    await publicadorEventos.publicar([new BajaPorFacturarDeshecha(datos)]);
    await auditoria.registrar({
      recurso: RECURSO_DE_BAJAS,
      registroId: hecho.entradaId,
      accion: 'anular',
      anterior: { ...datos, creadoPor: await ligas.creadorDe(hecho.entradaId) },
      motivo,
    });
  }

  private async leer(bajaId: string): Promise<{ baja: BajaGuardada; entradaId: string }> {
    const { bajas, ligas } = this.dependencias;
    const baja = await bajas.buscar(bajaId);
    if (!baja) throw new RecursoNoEncontrado('La baja');
    if (!baja.vigente) throw new BajaYaDeshecha();
    const entradas = await ligas.entradasDe([baja.movimientoId]);
    return { baja, entradaId: exigirDeLaMap(entradas, baja.movimientoId, 'La entrada').entradaId };
  }

  private async anularRebaja(operador: Operador, baja: BajaGuardada, motivo: string): Promise<void> {
    if (!baja.documentoDeAjusteId) return;
    const anulador = new AnularDocumento(this.dependencias, 'rebaja_de_costo');
    const pedido = { documentoId: baja.documentoDeAjusteId, motivo, moduloDelOrigen: 'inventarios' };
    await this.dependencias.publicadorEventos.publicar(await anulador.anularEnLaTransaccion(operador, pedido));
  }
}
