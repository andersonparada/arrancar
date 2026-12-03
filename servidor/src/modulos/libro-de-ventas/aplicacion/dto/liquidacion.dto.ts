import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { LiquidacionDeDocumento } from '../../dominio/liquidacion/liquidacion-de-documento.js';
import type {
  ClaseDeLiquidacion,
  MomentoDeLiquidacion,
  MotivoSinContraprestacion,
} from '../../dominio/liquidacion/clases-de-liquidacion.js';

/** Una liquidación de un documento sin destino (o la contrapartida de su anulación); el dinero, como texto. */
export interface LiquidacionDeVentaDto {
  id: string;
  momento: MomentoDeLiquidacion;
  clase: ClaseDeLiquidacion;
  monto: string;
  cuentaBancariaId: string | null;
  referencia: string | null;
  motivoSinContraprestacion: MotivoSinContraprestacion | null;
  motivo: string | null;
}

export const liquidacionADto = (liquidacion: LiquidacionDeDocumento): LiquidacionDeVentaDto => ({
  id: liquidacion.id,
  momento: liquidacion.momento,
  clase: liquidacion.clase,
  monto: deCentavos(liquidacion.monto),
  cuentaBancariaId: liquidacion.cuentaBancariaId,
  referencia: liquidacion.referencia,
  motivoSinContraprestacion: liquidacion.motivoSinContraprestacion,
  motivo: liquidacion.motivo,
});
