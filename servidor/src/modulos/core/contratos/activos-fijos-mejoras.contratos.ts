/**
 * Eventos de las mejoras y costos posteriores de `activos-fijos` (ver `docs/modulos/diseno-activos-fijos.md` §9), de
 * después de confirmar. Llevan la clase, el inciso fiscal, la ubicación y el período del activo; el dinero va en
 * centavos enteros (quetzales).
 */
import type { CostoDeEvento } from './activos-fijos-puente.contratos.js';

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** Se registró una mejora o un costo posterior en un activo en uso (los exceso son de una nota de crédito, V-6). */
    'activos-fijos.mejora_capitalizada': {
      empresaId: string;
      activoId: string;
      claseId: string;
      incisoFiscal: string;
      localidadId: string | null;
      departamentoId: string | null;
      fecha: string;
      periodo: string;
      mejoraId: string;
      clase: 'mejora' | 'costo_posterior';
      montoCentavos: number;
      vidaUtilRestanteContableMeses: number | null;
      excesoContableCentavos: number;
      excesoFiscalCentavos: number;
      /** Los costos que agrupa (versión 2): Contabilidad separa lo de la puente de lo manual. */
      costos: CostoDeEvento[];
    };
    /**
     * Se anuló una mejora o un costo posterior. Sus costos se avisan aparte (`costo_anulado`); aquí va lo que dejó de
     * exceso (V-6). Se publica siempre, también sin exceso.
     */
    'activos-fijos.mejora_anulada': {
      empresaId: string;
      activoId: string;
      claseId: string;
      incisoFiscal: string;
      localidadId: string | null;
      departamentoId: string | null;
      /** El día de la anulación. */
      fecha: string;
      periodo: string;
      mejoraId: string;
      clase: 'mejora' | 'costo_posterior';
      excesoContableCentavos: number;
      /** Solo se informa, para la conciliación del ISR. */
      excesoFiscalCentavos: number;
    };
  }
}
