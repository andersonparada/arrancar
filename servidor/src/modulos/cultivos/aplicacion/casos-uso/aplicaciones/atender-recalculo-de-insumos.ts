import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { EventoRegistrado } from '../../../../core/contratos/core.contratos.js';
import { tiposDeInventarioDe } from './datos-de-aplicacion-para-otros.js';
import { AjusteDeDivisionAVariacion, InsumosRecalculados } from '../../../dominio/eventos.js';
import type { InsumoAfectado, RecalculosDeInsumos, ReferenciasDeAplicaciones } from '../../puertos/aplicaciones.js';

const NOMBRE_DEL_EVENTO = 'inventarios.costo_recalculado';

/** Lo que Cultivos usa de `inventarios.costo_recalculado`. */
interface DiferenciasDeCosto {
  diferencias: Array<{ movimientoId: string; diferenciaCentavos: number }>;
}

interface Recalculo {
  operador: Operador;
  eventoId: string;
  fecha: string;
  afectado: InsumoAfectado;
  diferenciaCentavos: number;
}

/**
 * Escucha `core.eventos_registrados`: cuando Inventarios recostea una salida a producción de una aplicación (una compra
 * con fecha anterior, una anulación), la diferencia llega al ciclo si está abierto y a variación si ya cerró. Corre
 * dentro de la transacción de quien causó el recálculo, que puede no ver la localidad del ciclo: lee y escribe por
 * funciones `security definer` y no por la RLS del operador (S-1, §5.17).
 */
export class AtenderRecalculoDeInsumos {
  constructor(
    private readonly dependencias: {
      recalculos: RecalculosDeInsumos;
      referencias: ReferenciasDeAplicaciones;
      reloj: Reloj;
      publicadorDeEventos: PublicadorEventos;
    },
  ) {}

  async ejecutar(operador: Operador, eventos: readonly EventoRegistrado[]): Promise<void> {
    for (const evento of eventos) {
      if (evento.nombre !== NOMBRE_DEL_EVENTO) continue;
      await this.recalcular(operador, evento);
    }
  }

  private async recalcular(operador: Operador, evento: EventoRegistrado): Promise<void> {
    const { diferencias } = evento.datos as DiferenciasDeCosto;
    const afectados = await this.dependencias.recalculos.aplicacionesDe(diferencias.map((d) => d.movimientoId));
    if (afectados.length === 0) return;
    const fecha = await this.dependencias.reloj.hoy(operador);
    for (const afectado of afectados) {
      const diferencia = diferencias.find((d) => d.movimientoId === afectado.movimientoId);
      if (diferencia) await this.registrar({ operador, eventoId: evento.id, fecha, afectado, ...diferencia });
    }
  }

  /** Registra la diferencia y, si era nueva, la anuncia a los demás módulos. */
  private async registrar({ operador, eventoId, fecha, afectado, diferenciaCentavos }: Recalculo): Promise<void> {
    const { aplicacionId, movimientoId } = afectado;
    const tratamiento = await this.dependencias.recalculos.registrar({
      ...{ aplicacionId, movimientoId, eventoId, fecha, diferenciaCentavos },
    });
    if (tratamiento === null) return;
    const tipoDeInventario = await this.tipoDeInventarioDe(afectado.articuloId);
    await this.dependencias.publicadorDeEventos.publicar([
      new InsumosRecalculados({
        ...{ ...afectado, fecha, tipoDeInventario, diferenciaCentavos, tratamiento },
        empresaId: operador.empresaId,
      }),
      ...(await this.ajustesDeDivision({ operador, eventoId, afectado, tipoDeInventario })),
    ]);
  }

  /** La parte del recálculo que le tocaba a ciclos nuevos de divisiones ya cerrados: va a variación (§22.3). */
  private async ajustesDeDivision(entrada: {
    operador: Operador;
    eventoId: string;
    afectado: InsumoAfectado;
    tipoDeInventario: string;
  }): Promise<AjusteDeDivisionAVariacion[]> {
    const { operador, eventoId, afectado, tipoDeInventario } = entrada;
    const ajustes = await this.dependencias.recalculos.ajustesAVariacion(afectado.movimientoId, eventoId);
    const { localidadId, cultivoId, claseDeCiclo } = afectado;
    return ajustes.map(
      (ajuste) =>
        new AjusteDeDivisionAVariacion({
          ...{ empresaId: operador.empresaId, localidadId, cultivoId, claseDeCiclo, tipoDeInventario },
          ...{ ajusteId: ajuste.ajusteId, divisionId: ajuste.divisionId, cicloNuevoId: ajuste.cicloNuevoId },
          ...{ cicloId: ajuste.cicloDeOrigenId, fecha: ajuste.fecha, montoCentavos: ajuste.montoCentavos },
        }),
    );
  }

  private async tipoDeInventarioDe(articuloId: string): Promise<string> {
    const articulos = await this.dependencias.referencias.insumos([articuloId]);
    return tiposDeInventarioDe(articulos).get(articuloId) ?? '';
  }
}
