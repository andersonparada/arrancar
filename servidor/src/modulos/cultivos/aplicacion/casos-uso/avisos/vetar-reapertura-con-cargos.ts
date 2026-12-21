import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { EventoRegistrado } from '../../../../core/contratos/core.contratos.js';
import {
  impedimentosParaAnular,
  mensajeDeReaperturaVetada,
  motivoDeAnulacionPorReapertura,
  ReaperturaConCargosDeCultivos,
  type CargoVigenteDelMes,
} from '../../../dominio/reglas-de-reapertura.js';
import type {
  AnuladorDeCargos,
  CargosVigentesDelMes,
  ModoAlReabrirActivosFijos,
  PermisosDelOperador,
} from '../../puertos/reapertura-de-activos-fijos.js';

const EVENTO = 'activos-fijos.depreciacion_reabierta';
const PERMISO_ANULAR = 'cultivos.cargos-por-depreciacion.anular';
const PERMISO_VER_COSTOS = 'cultivos.costos.ver';

interface Reapertura {
  periodo: string;
  motivo: string;
}

/**
 * Responde a `activos-fijos.depreciacion_reabierta` (llega por `core.eventos_registrados`, dentro de la transacción de
 * quien reabre): un mes con cargos vigentes de Cultivos no se reabre, porque se capitalizaría una depreciación que ya no
 * existe. Con `cultivos.depreciacion.al_reabrir_activos_fijos` en `anular_cargos` anula todos los cargos del mes en esa
 * misma transacción, si quien reabre puede y todos se pueden anular; si no, veta igual que con `bloquear`. Nunca anula
 * una parte. Lee por una función `security definer`: quien reabre puede no ver las localidades (S-1).
 */
export class VetarReaperturaConCargos {
  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: UnidadDeTrabajo;
      cargos: CargosVigentesDelMes;
      modo: ModoAlReabrirActivosFijos;
      permisos: PermisosDelOperador;
      anulador: AnuladorDeCargos;
    },
  ) {}

  /** @throws ReaperturaConCargosDeCultivos si el mes tiene cargos vigentes y no se pueden o no se deben anular. */
  ejecutar(operador: Operador, eventos: readonly EventoRegistrado[]): Promise<void> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      for (const evento of eventos) {
        if (evento.nombre === EVENTO) await this.revisar(operador, evento.datos as Reapertura);
      }
    });
  }

  private async revisar(operador: Operador, reapertura: Reapertura): Promise<void> {
    const mes = `${reapertura.periodo.slice(0, 7)}-01`;
    await this.dependencias.cargos.bloquearMes(mes);
    const cargos = await this.dependencias.cargos.delMes(mes);
    if (cargos.length === 0) return;
    const impedimentos = impedimentosParaAnular(cargos);
    const modo = await this.dependencias.modo.paraEmpresa(operador);
    const sinAlcance = modo === 'anular_cargos' && !(await this.puedeAnularTodos(operador, cargos));
    if (modo === 'anular_cargos' && !sinAlcance && impedimentos.length === 0)
      return this.anularTodos(operador, { mes, cargos, motivo: reapertura.motivo });
    const verMontos = await this.dependencias.permisos.tiene(operador, PERMISO_VER_COSTOS);
    throw new ReaperturaConCargosDeCultivos(
      mensajeDeReaperturaVetada({ mes, cargos, verMontos, impedimentos, faltaPermisoParaAnular: sinAlcance }),
    );
  }

  /** Quien reabre tiene el permiso de anular y ve la localidad de cada cargo. */
  private async puedeAnularTodos(operador: Operador, cargos: readonly CargoVigenteDelMes[]): Promise<boolean> {
    if (!(await this.dependencias.permisos.tiene(operador, PERMISO_ANULAR))) return false;
    const visibles = await this.dependencias.anulador.visibles(cargos.map((cargo) => cargo.cargoId));
    return visibles.size === cargos.length;
  }

  private async anularTodos(
    operador: Operador,
    entrada: { mes: string; cargos: readonly CargoVigenteDelMes[]; motivo: string },
  ): Promise<void> {
    const motivo = motivoDeAnulacionPorReapertura(entrada.mes, entrada.motivo);
    for (const cargo of entrada.cargos)
      await this.dependencias.anulador.anular(operador, { cargoId: cargo.cargoId, motivo, porReapertura: true });
  }
}
