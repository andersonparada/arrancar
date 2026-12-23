import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RetiroDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import type { DependenciasDePagos } from '../pagos/dependencias-de-pagos.js';

export type LecturaDeEntregas = Pick<DependenciasDePagos, 'bancos'> & {
  politicasDeAnticipos: Pick<PoliticasDeAnticipos, 'separacionDeFunciones'>;
};

/** El retiro que se abre (sin movimiento todavía) o el ya abierto. */
export type RetiroParaEvaluar = Pick<RetiroDePlanilla, 'forma' | 'custodio' | 'montoCentavos' | 'fecha'> & {
  movimientoId?: string | null;
};

/**
 * ¿Quien registró un anticipo queda fuera de sacarlo por este retiro? (§37.29, 1 y 2). Sí, si Bancos aplica su aprobación
 * al retiro (sin contar su propio movimiento) o si `planilla.anticipos.separacion_de_funciones` está en `bloquear`. No lee
 * la variable de los retiros. Una sola respuesta para abrir (tope), asignar y entregar.
 */
export async function entregasBloqueadas(
  { bancos, politicasDeAnticipos }: LecturaDeEntregas,
  operador: Operador,
  { forma, custodio, montoCentavos, fecha, movimientoId }: RetiroParaEvaluar,
): Promise<boolean> {
  if (await bancos.estaActivo(operador)) {
    const pago = { tipo: forma, beneficiario: custodio, montoCentavos, fecha };
    const excluir = movimientoId ? { excluirMovimientoId: movimientoId } : {};
    if ((await bancos.evaluarAprobacion(operador, { ...pago, ...excluir })).aplica) return true;
  }
  return (await politicasDeAnticipos.separacionDeFunciones(operador)) === 'bloquear';
}
