import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import type { ClaseDeDocumento } from './documento.js';
import type { RenglonDePlan } from './plan-de-documento.js';

/** Lo que se hace al vender no se guarda en bodega: no admite entradas nuevas ni se cuenta (PRO-0c). */
export class ArticuloSinExistencia extends ReglaDeNegocioInfringida {
  readonly codigo = 'articulo_sin_existencia';

  constructor(codigo: string) {
    super(
      `El artículo ${codigo} se hace al vender y no lleva existencia: no admite entradas. Lo que quede se puede sacar.`,
    );
  }
}

/** Las devoluciones, las anulaciones y los traslados no son entradas nuevas: mueven lo que ya había. */
const CLASES_DE_ENTRADA_NUEVA: readonly ClaseDeDocumento[] = [
  'saldo_inicial',
  'entrada_manual',
  'recepcion_de_compra',
  'entrada_de_produccion',
  'entrada_por_facturar',
];

/** En un ajuste solo es entrada nueva el sobrante: el error de registro devuelve lo que salió de más. */
export function esEntradaNueva(clase: ClaseDeDocumento, renglon: RenglonDePlan): boolean {
  if (CLASES_DE_ENTRADA_NUEVA.includes(clase)) return true;
  return clase === 'ajuste' && renglon.sentido === 'entrada' && !renglon.movimientoDeOrigenId;
}

/** @throws ArticuloSinExistencia si algún renglón mete mercadería de un artículo que no la lleva. */
export function exigirQueAdmitaEntradas(
  clase: ClaseDeDocumento,
  renglones: readonly RenglonDePlan[],
  articulos: ReadonlyMap<string, { codigo: string; llevaExistencia?: boolean }>,
): void {
  for (const renglon of renglones) {
    const articulo = articulos.get(renglon.articuloId);
    if (articulo?.llevaExistencia === false && esEntradaNueva(clase, renglon)) {
      throw new ArticuloSinExistencia(articulo.codigo);
    }
  }
}
