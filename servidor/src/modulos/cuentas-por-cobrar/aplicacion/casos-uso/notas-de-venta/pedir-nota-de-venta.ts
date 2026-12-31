import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import type { DependenciasDeNotasDeVenta } from '../../apoyo/notas-de-venta/dependencias.js';
import { RECURSO_DE_NOTAS_DE_VENTA } from '../../apoyo/notas-de-venta/dependencias.js';
import { pedidoDeLaNota } from '../../apoyo/notas-de-venta/documento-de-la-nota.js';
import { huellaDeLaNota } from '../../apoyo/notas-de-venta/huella-de-la-nota.js';
import { prepararLaNota, type NotaPreparada } from '../../apoyo/notas-de-venta/preparar-la-nota.js';
import { exigirSegundaPersona } from '../../apoyo/notas-de-venta/segunda-persona.js';
import type { PedidoDeNotaDeVenta, RevisionDeNotaDeVentaDto } from '../../dto/nota-de-venta.dto.js';
import { ClaveDeIdempotenciaReutilizada } from '../../errores-de-ventas.js';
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

export interface NotaPedidaDto {
  id: string;
  avisos: string[];
  /** Ya se había pedido con esta clave: no se pidió otra. */
  repetida: boolean;
}

/** Pide la nota al certificador: nada se mueve hasta que la confirme. */
export class PedirNotaDeVenta extends CasoDeUsoConFuncion<PedidoDeNotaDeVenta, NotaPedidaDto, AsignacionesDelUsuario> {
  constructor(private readonly dependencias: DependenciasDeNotasDeVenta) {
    super(dependencias.guardia);
  }

  protected override antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    return asignacionesDe(this.dependencias, operador);
  }

  readonly requisito = segunLaOperacion('Rebaja o suma a una venta que ya existe.');

  protected async correr(operador: Operador, pedido: PedidoDeNotaDeVenta, asignaciones: AsignacionesDelUsuario) {
    const previa = await this.laYaPedida(pedido);
    if (previa) return { id: previa, avisos: [], repetida: true };
    const preparada = await prepararLaNota(this.dependencias, operador, { pedido, asignaciones });
    const autorizacionId = pedido.autorizacionId ?? null;
    await exigirSegundaPersona(this.dependencias, operador, { preparada, autorizacionId });
    await this.cerrarLasRechazadas(operador, pedido.ventaId);
    const id = crypto.randomUUID();
    await this.encolarYGuardar(operador, { id, pedido, preparada });
    return { id, avisos: preparada.revision.avisos, repetida: false };
  }

  /**
   * La venta se toma antes de buscar: dos envíos a la vez de la misma ventana no piden dos notas.
   * @throws ClaveDeIdempotenciaReutilizada si la clave trae otro contenido.
   */
  private async laYaPedida(pedido: PedidoDeNotaDeVenta): Promise<string | null> {
    const { ventas, notas } = this.dependencias;
    await ventas.bloquearVenta(pedido.ventaId);
    const previa = await notas.porClave(pedido.claveDeIdempotencia!);
    if (previa && previa.hashDelContenido !== huellaDeLaNota(pedido)) throw new ClaveDeIdempotenciaReutilizada();
    return previa?.id ?? null;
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
      lineaId: pedido.lineaId ?? null,
    });
    const { solicitudId } = await facturas.pedir(operador, solicitud);
    const { venta } = situacion;
    await notas.crear({
      ...{ id, empresaId: operador.empresaId, ventaId: venta.id, cajaId: venta.cajaId, claseDeCaja: venta.claseDeCaja },
      ...{ clase: pedido.clase, tipoDte, conceptoDeIngresoId: pedido.conceptoDeIngresoId, montoCentavos, motivo },
      ...{ interes: interes?.calculo ?? null, solicitudId, lineaId: pedido.lineaId ?? null },
      claveDeIdempotencia: pedido.claveDeIdempotencia!,
      hashDelContenido: huellaDeLaNota(pedido),
    });
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_NOTAS_DE_VENTA, registroId: id, accion: 'confirmar', motivo },
      anterior: { ventaId: venta.id, clase: pedido.clase, tipoDte, monto: pedido.monto, interes: pedido.interes },
    });
  }
}
