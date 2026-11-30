import { etiquetaDe } from '../../../dominio/documento-por-pagar.js';
import { DeudaReconocidaConMovimientos } from '../../errores-de-cheques-anulados.js';
import {
  noEstarEnContrasena,
  noTenerPagosVigentes,
  noTenerReintegrosVigentes,
  type ReglaDeBaja,
} from '../../../dominio/reglas-de-baja.js';

/** Notas aplicadas (hechas o recibidas), ajustes vigentes o notas que la corrigen: la deuda ya tiene movimientos. */
export const noTenerMovimientosLaDeuda: ReglaDeBaja = ({
  documento,
  hechas,
  recibidas,
  ajustes,
  notasQueLoCorrigen,
}) => {
  const ajustada = ajustes.some(({ estado }) => estado === 'vigente');
  if (hechas.length > 0 || recibidas.length > 0 || ajustada || notasQueLoCorrigen > 0)
    throw new DeudaReconocidaConMovimientos(etiquetaDe(documento));
};

/** Deshacer «reconocer» anula el cargo: solo si no tiene pagos, contraseña, notas ni ajustes vigentes. */
export const REGLAS_PARA_DESHACER_DEUDA_RECONOCIDA: readonly ReglaDeBaja[] = [
  noTenerPagosVigentes,
  noTenerReintegrosVigentes,
  noEstarEnContrasena,
  noTenerMovimientosLaDeuda,
];
