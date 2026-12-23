import { ligadoPorSuOrigen, type MovimientoLigado } from '../../core/contratos/bancos-movimientos-ligados.contratos.js';
import type { CasoDeOrigen } from '../../core/contratos/bancos-movimientos-ligados.contratos.js';
import type { Anticipo } from './anticipos.js';
import { AnticipoCobrado, AnticipoConGastos, AnticipoLiquidado } from './errores-de-anticipos.js';
import { exigirAnticipoAnulable, type RevisionDeAnulacion } from './reglas-del-anticipo.js';

/** El anticipo cuya entrega es ese movimiento, con lo que decide si se anula. */
export interface AnticipoDeUnMovimiento extends RevisionDeAnulacion {
  movimientoId: string;
  anticipo: Pick<Anticipo, 'estado' | 'numero' | 'anioDeNumero'>;
}

const casoDelCobrado = ({ anticipo }: AnticipoDeUnMovimiento): CasoDeOrigen =>
  anticipo.estado === 'liquidado' ? 'anticipo_cobrado_liquidado' : 'anticipo_cobrado';

/** Con la misma regla con la que se rechaza anular; `null` si se puede o si ya está anulado. */
function casoDelAnticipo(uno: AnticipoDeUnMovimiento): CasoDeOrigen | null {
  try {
    exigirAnticipoAnulable(uno.anticipo, uno);
    return null;
  } catch (error) {
    if (error instanceof AnticipoCobrado) return casoDelCobrado(uno);
    if (error instanceof AnticipoLiquidado) return 'anticipo_liquidado';
    return error instanceof AnticipoConGastos ? 'anticipo_con_gastos' : null;
  }
}

export function movimientosLigadosAAnticipos(anticipos: readonly AnticipoDeUnMovimiento[]): MovimientoLigado[] {
  return anticipos.flatMap((uno) => {
    const caso = casoDelAnticipo(uno);
    return caso ? [ligadoPorSuOrigen('cuentas-por-liquidar', uno.movimientoId, caso)] : [];
  });
}
