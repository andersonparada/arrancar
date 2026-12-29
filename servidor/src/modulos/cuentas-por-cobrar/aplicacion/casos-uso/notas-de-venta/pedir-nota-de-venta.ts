import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import type { DependenciasDeNotasDeVenta } from '../../apoyo/notas-de-venta/dependencias.js';
import { RECURSO_DE_NOTAS_DE_VENTA } from '../../apoyo/notas-de-venta/dependencias.js';
import { pedidoDeLaNota } from '../../apoyo/notas-de-venta/documento-de-la-nota.js';
import { prepararLaNota, type NotaPreparada } from '../../apoyo/notas-de-venta/preparar-la-nota.js';
import type { PedidoDeNotaDeVenta, RevisionDeNotaDeVentaDto } from '../../dto/nota-de-venta.dto.js';
import { CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

const asignacionesDe = (
  { permisosDeUsuario }: DependenciasDeNotasDeVenta,
  operador: Operador,
): Promise<AsignacionesDelUsuario> => permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);

/** Lo que pasaría con la nota, sin pedirla ni guardar nada. */
export class RevisarNotaDeVenta extends CasoDeUsoConFuncion<
  PedidoDeNotaDeVenta,
  RevisionDeNotaDeVentaDto,
  AsignacionesDelUsuario
> {
  constructor(private readonly dependencias: DependenciasDeNotasDeVenta) {
    super(dependencias.guardia);
  }

  protected override antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    return asignacionesDe(this.dependencias, operador);
  }

  readonly requisito = segunLaOperacion('Ensaya la nota en el libro y la deshace.');

  protected async correr(operador: Operador, pedido: PedidoDeNotaDeVenta, asignaciones: AsignacionesDelUsuario) {
    const { revision } = await prepararLaNota(this.dependencias, operador, { pedido, asignaciones });
    return revision;
  }
}

/** Pide la nota al certificador: nada se mueve hasta que la confirme. */
export class PedirNotaDeVenta extends CasoDeUsoConFuncion<
  PedidoDeNotaDeVenta,
  { id: string; avisos: string[] },
  AsignacionesDelUsuario
> {
  constructor(private readonly dependencias: DependenciasDeNotasDeVenta) {
    super(dependencias.guardia);
  }

  protected override antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    return asignacionesDe(this.dependencias, operador);
  }

  readonly requisito = segunLaOperacion('Rebaja o suma a una venta que ya existe.');

  protected async correr(operador: Operador, pedido: PedidoDeNotaDeVenta, asignaciones: AsignacionesDelUsuario) {
    const preparada = await prepararLaNota(this.dependencias, operador, { pedido, asignaciones });
    await this.cerrarLasRechazadas(operador, pedido.ventaId);
    const id = crypto.randomUUID();
    await this.encolarYGuardar(operador, { id, pedido, preparada });
    return { id, avisos: preparada.revision.avisos };
  }

  /** La anterior rechazada deja de pedir atención en la bandeja. */
  private async cerrarLasRechazadas(operador: Operador, ventaId: string): Promise<void> {
    const { notas, facturas } = this.dependencias;
    for (const nota of await notas.deLaVenta(ventaId)) {
      if (nota.estado === 'rechazada') await facturas.cerrar(operador, nota.id);
    }
  }

  private async encolarYGuardar(
    operador: Operador,
    { id, pedido, preparada }: { id: string; pedido: PedidoDeNotaDeVenta; preparada: NotaPreparada },
  ): Promise<void> {
    const { facturas, notas, auditoria } = this.dependencias;
    const { situacion, tipoDte, montoCentavos, interes, hoy } = preparada;
    const { motivo } = pedido;
    const solicitud = await pedidoDeLaNota(this.dependencias, {
      ...{ operador, situacion, notaId: id, tipoDte, montoCentavos, motivo, hoy, interes: pedido.interes },
    });
    const { solicitudId } = await facturas.pedir(operador, solicitud);
    const { venta } = situacion;
    await notas.crear({
      ...{ id, empresaId: operador.empresaId, ventaId: venta.id, cajaId: venta.cajaId, claseDeCaja: venta.claseDeCaja },
      ...{ clase: pedido.clase, tipoDte, conceptoDeIngresoId: pedido.conceptoDeIngresoId, montoCentavos, motivo },
      ...{ interes: interes?.calculo ?? null, solicitudId },
    });
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_NOTAS_DE_VENTA, registroId: id, accion: 'confirmar', motivo },
      anterior: { ventaId: venta.id, clase: pedido.clase, tipoDte, monto: pedido.monto, interes: pedido.interes },
    });
  }
}
