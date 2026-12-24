import { marcadaParaCuentasPorPagar } from '../../armador-de-datos-de-eventos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { conTercero } from '../../../dominio/asignacion-de-tercero.js';
import {
  CantidadInvalidaParaReclasificar,
  MAXIMO_DE_MOVIMIENTOS_A_RECLASIFICAR,
  NoEsUnChequeParaReclasificar,
} from '../../../dominio/errores-de-conceptos.js';
import { TerceroNoAsignable } from '../../../dominio/errores-de-tercero.js';
import type { AsignacionDeTercero, ResultadoDeAsignacion } from '../../dto/movimiento.dto.js';
import type { TerceroDelMovimiento } from '../../tercero-del-movimiento.js';
import { movimientoExistente, type DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import type { ClaseDeReclasificacion } from './reclasificador-de-un-movimiento.js';

type Dependencias = Pick<
  DependenciasDeMovimientos,
  'unidadDeTrabajo' | 'repositorio' | 'consultas' | 'auditoria' | 'eventos'
> & { terceros: TerceroDelMovimiento };

/**
 * Dice de quién es el dinero de notas o cheques ya registrados (CT-TER-B): hasta 200 y todo o nada. No toca dinero ni
 * fechas, así que procede en meses conciliados. Cada cambio queda en la auditoría como `corregir` y se publica como una
 * reclasificación, para que Contabilidad pase la línea al otro tercero.
 */
export class AsignarTercero {
  constructor(
    private readonly dependencias: Dependencias,
    private readonly clase: ClaseDeReclasificacion = 'notas',
  ) {}

  /**
   * @throws CantidadInvalidaParaReclasificar si son 0 o más de 200, o si un movimiento se repite.
   * @throws TerceroNoAsignable si alguno no es una nota o un cheque suelto y vigente, o está marcado para Cuentas por
   *   pagar.
   * @throws RecursoNoEncontrado o TerceroInactivo si el tercero no se puede elegir.
   */
  async ejecutar(operador: Operador, asignaciones: readonly AsignacionDeTercero[]): Promise<ResultadoDeAsignacion> {
    const ids = new Set(asignaciones.map(({ movimientoId }) => movimientoId));
    if (ids.size !== asignaciones.length || ids.size === 0 || ids.size > MAXIMO_DE_MOVIMIENTOS_A_RECLASIFICAR) {
      throw new CantidadInvalidaParaReclasificar();
    }
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      let asignados = 0;
      for (const asignacion of asignaciones) if (await this.asignar(operador, asignacion)) asignados += 1;
      return { asignados, sinCambio: asignaciones.length - asignados };
    });
  }

  /** @returns si cambió (falso si ya decía eso). */
  private async asignar(operador: Operador, { movimientoId, terceroId }: AsignacionDeTercero): Promise<boolean> {
    const { repositorio, consultas, terceros } = this.dependencias;
    const movimiento = await movimientoExistente(repositorio, movimientoId);
    const anterior = await consultas.obtener(movimientoId);
    this.exigirClase(anterior.tipo);
    const cambiado = conTercero(movimiento, terceroId);
    if (marcadaParaCuentasPorPagar(anterior)) throw new TerceroNoAsignable();
    if (anterior.terceroId === terceroId) return false;
    await terceros.exigirElegible(terceroId);
    await repositorio.guardar(cambiado);
    const actual = await consultas.obtener(movimientoId);
    await this.dependencias.auditoria.registrar({
      recurso: 'bancos.movimientos',
      registroId: movimientoId,
      accion: 'corregir',
      anterior,
      motivo: `Tercero: de «${anterior.terceroNombre ?? 'sin indicar'}» a «${actual.terceroNombre ?? 'sin indicar'}»`,
    });
    await this.dependencias.eventos.reclasificado(operador, anterior, actual);
    return true;
  }

  private exigirClase(tipo: string): void {
    const esCheque = tipo === 'cheque';
    if (this.clase === 'cheques' && !esCheque) throw new NoEsUnChequeParaReclasificar();
    if (this.clase === 'notas' && esCheque) throw new TerceroNoAsignable();
  }
}
