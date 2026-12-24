import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { claseDelCargo, type Castigo, type Recuperacion } from '../../../dominio/castigo.js';
import type { DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';

const comunes = (operador: Operador, castigo: Omit<Castigo, 'estado' | 'archivoId'>, cargo: DocumentoPorCobrar) => ({
  empresaId: operador.empresaId,
  castigoId: castigo.id,
  clienteId: castigo.clienteId,
  documentoId: castigo.cargoId,
  claseDelCargo: claseDelCargo(cargo),
  tipoDelCargo: cargo.tipo,
  regimenIsr: castigo.regimenIsr,
});

export const datosDelCastigo = (operador: Operador, castigo: Castigo, cargo: DocumentoPorCobrar) => ({
  ...comunes(operador, castigo, cargo),
  causa: castigo.causa,
  montoCentavos: castigo.montoCentavos,
  fecha: castigo.fecha,
});

export const datosDeLaRecuperacion = (
  operador: Operador,
  recuperacion: Recuperacion,
  { castigo, documento }: { castigo: Castigo; documento: DocumentoPorCobrar },
) => ({
  ...comunes(operador, castigo, documento),
  recuperacionId: recuperacion.id,
  montoCentavos: recuperacion.montoCentavos,
  fecha: recuperacion.fecha,
});
