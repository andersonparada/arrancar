import { agruparPor } from '../../../core/compartido/dominio/agrupar.js';
import type {
  LigaDeMovimiento,
  MovimientoLigado,
} from '../../../core/contratos/bancos-movimientos-ligados.contratos.js';
import type { CambioDeMovimiento } from '../../../core/contratos/bancos.contratos.js';
import type { EstadoDeCobro } from './cobro.js';

/** De un cobro con nota ligada, lo que decide qué cambios rechaza y cómo se explica. */
export interface CobroDeUnaNota {
  movimientoId: string;
  cobroId: string;
  /** El número tal como se imprimió en el recibo. */
  numero: string;
  estado: EstadoDeCobro;
}

const CON_COBRO_EN_EFECTO: readonly CambioDeMovimiento[] = [
  'anular',
  'corregir',
  'desmarcar',
  'eliminar',
  'reclasificar',
];

const liga = (situacion: LigaDeMovimiento['situacion'], cobros: readonly CobroDeUnaNota[]): LigaDeMovimiento => ({
  modulo: 'cuentas-por-cobrar',
  clase: 'cobros',
  situacion,
  documentos: cobros.map(({ cobroId, numero }) => ({ id: cobroId, numero })),
});

/** Manda lo vigente; sin ello, el rechazado (que tampoco deja cambiar la nota) y, al final, lo anulado. */
function ligadoDe(movimientoId: string, suyos: readonly CobroDeUnaNota[]): MovimientoLigado {
  for (const [estado, situacion] of [
    ['vigente', 'vigente'],
    ['rechazado', 'rechazada'],
  ] as const) {
    const enEfecto = suyos.filter((cobro) => cobro.estado === estado);
    if (enEfecto.length > 0) return { movimientoId, impide: CON_COBRO_EN_EFECTO, liga: liga(situacion, enEfecto) };
  }
  return { movimientoId, impide: ['eliminar'], liga: liga('anulada', []) };
}

/**
 * Lo que `AtenderMovimientoPorCambiar` rechazaría: con un cobro vigente o rechazado, todo; con solo anulados,
 * eliminar (el cobro lo sigue citando). Las notas de depósito las protege su origen.
 */
export function movimientosLigadosACobros(cobros: readonly CobroDeUnaNota[]): MovimientoLigado[] {
  return [...agruparPor(cobros, (cobro) => cobro.movimientoId)].map(([movimientoId, suyos]) =>
    ligadoDe(movimientoId, suyos),
  );
}
