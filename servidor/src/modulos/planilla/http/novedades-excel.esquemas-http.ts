import { z } from 'zod';
import {
  decimalObligatorio,
  enteroOpcional,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

/** Una fila del Excel de novedades de aguinaldo y de Bono 14: la clase siempre es `monto`; el período puede faltar. */
export const esquemaNovedadDePrestacionEnExcel = z.object({
  trabajadorId: idObligatorio(),
  conceptoId: idObligatorio(),
  fecha: fechaObligatoria(),
  monto: decimalObligatorio(2),
  periodoDePrestacion: fechaOpcional(),
  observaciones: textoOpcional(300),
  planilla: enteroOpcional(),
});
