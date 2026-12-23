import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type { RenglonDeInsumoRecalculado } from '../../../../core/contratos/cultivos.contratos.js';
import type { FechasAbiertas } from '../../puertos/asignaciones.js';
import type {
  AjusteDeRecalculo,
  PedidoDeRecalculos,
  RecalculoHecho,
  RecalculoPorRegistrar,
  RecalculosDeInsumos,
  ReferenciasDeAplicaciones,
} from '../../puertos/aplicaciones.js';
import { tiposDeInventarioDe } from './datos-de-aplicacion-para-otros.js';
import { eventoDeAjuste } from './eventos-de-ajuste-de-division.js';
import { eventoDeRecalculos } from './eventos-de-recalculo.js';

export interface DependenciasDelRegistrador {
  recalculos: RecalculosDeInsumos;
  referencias: ReferenciasDeAplicaciones;
  fechas: FechasAbiertas;
  publicadorDeEventos: PublicadorEventos;
}

type Registrado = RecalculoPorRegistrar & RecalculoHecho;

/**
 * Registra lo que falta de unos insumos aplicados (su costo propio o su parte de un flete, una rebaja o el ajuste de un
 * cierre) y lo anuncia en una sola publicación. El monto lo calcula la base: repetir el pedido no registra nada.
 */
export class RegistradorDeRecalculos {
  constructor(private readonly dependencias: DependenciasDelRegistrador) {}

  async registrar(operador: Operador, pedido: PedidoDeRecalculos & { eventoId: string | null }): Promise<void> {
    const { movimientos, documentos, eventoId } = pedido;
    const pendientes = await this.dependencias.recalculos.porRegistrar({ movimientos, documentos });
    if (pendientes.length === 0) return;
    const registrados = await this.anotar(operador, { pendientes, eventoId });
    if (registrados.length === 0) return;
    await this.dependencias.publicadorDeEventos.publicar(await this.eventos(operador, registrados));
  }

  /** Uno por uno, en el orden recibido (así los candados se toman siempre igual), con su primer día abierto. */
  private async anotar(
    operador: Operador,
    { pendientes, eventoId }: { pendientes: RecalculoPorRegistrar[]; eventoId: string | null },
  ): Promise<Registrado[]> {
    const fechaAbierta = await this.fechasAbiertas(operador, pendientes);
    const registrados: Registrado[] = [];
    for (const pendiente of pendientes) {
      const fecha = fechaAbierta(pendiente.fecha);
      const { movimientoId, documentoDeCostoId } = pendiente;
      const hecho = await this.dependencias.recalculos.registrar({ movimientoId, documentoDeCostoId, eventoId, fecha });
      if (hecho) registrados.push({ ...pendiente, ...hecho, fecha });
    }
    return registrados;
  }

  /** Con el mes de un movimiento o documento ya cerrado, lo registra el primer día abierto; una consulta por mes. */
  private async fechasAbiertas(operador: Operador, pendientes: readonly RecalculoPorRegistrar[]) {
    const mes = (fecha: string) => fecha.slice(0, 7);
    const porMes = new Map<string, string | null>();
    for (const { fecha } of pendientes)
      if (!porMes.has(mes(fecha)))
        porMes.set(mes(fecha), await this.dependencias.fechas.primerDiaAbierto(operador, fecha));
    return (fecha: string) => porMes.get(mes(fecha)) ?? fecha;
  }

  /** Un solo evento con todos y, después, lo que cada uno movió por ciclos nuevos de divisiones (§22.3). */
  private async eventos(operador: Operador, registrados: readonly Registrado[]): Promise<EventoDominio[]> {
    const { recalculos, referencias } = this.dependencias;
    const { empresaId } = operador;
    const ajustes = await recalculos.ajustesDe(registrados.map((r) => r.recalculoId));
    const articulos = await referencias.insumos([...new Set(registrados.map((r) => r.articuloId))]);
    const tipos = tiposDeInventarioDe(articulos);
    const renglones = registrados.map((r) => renglonDe(r, tipos.get(r.articuloId) ?? ''));
    return [
      eventoDeRecalculos(empresaId, renglones),
      ...registrados.flatMap(({ recalculoId, articuloId }) =>
        ajustes
          .filter((a: AjusteDeRecalculo) => a.recalculoId === recalculoId)
          .map((ajuste) => eventoDeAjuste({ empresaId, tipoDeInventario: tipos.get(articuloId) ?? '', ajuste })),
      ),
    ];
  }
}

function renglonDe(registrado: Registrado, tipoDeInventario: string): RenglonDeInsumoRecalculado {
  const { recalculoId, aplicacionId, cicloId, cultivoId, claseDeCiclo, localidadId } = registrado;
  const { movimientoId, articuloId, fecha, diferenciaCentavos, tratamiento, documentoDeCostoId } = registrado;
  return {
    ...{ recalculoId, aplicacionId, cicloId, cultivoId, claseDeCiclo, localidadId, movimientoId, articuloId },
    ...{ tipoDeInventario, fecha, diferenciaCentavos, tratamiento, documentoDeCostoId, restituyeAId: null },
    contrapartida: documentoDeCostoId === null ? 'inventario' : 'variacion',
  };
}
