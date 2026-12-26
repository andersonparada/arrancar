import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { totalesDelEstimado } from '../../dominio/declaraciones/cuota-minima.js';
import type { AjusteDePersona, MotivoDeRevision } from '../../dominio/declaraciones/datos-de-la-cuota-minima.js';
import type { VistaDeMontos } from './planilla.dto.js';

/** El estimado de una persona; el dinero va como texto, o `null` sin ver montos. */
export interface PersonaDeLaCuotaMinimaDto {
  trabajadorId: string;
  nombre: string;
  salario: string | null;
  base: string | null;
  diasDeRelacion: number;
  diasDelPeriodo: number;
  calculado: boolean;
  ajuste: string | null;
  /** Lo más que el IGSS podría pedir por encima del estimado; `null` en la vista previa parcial. */
  podriaPedirMas: string | null;
  revisar: MotivoDeRevision[];
}

/** El estimado de la cuota mínima de un mes. Es un estimado: manda la cifra del portal del IGSS. */
export interface CuotaMinimaDto {
  completo: boolean;
  /** Vista previa de un mes en curso, con lo aprobado hasta hoy. */
  parcial: boolean;
  ajuste: string | null;
  podriaPedirMas: string | null;
  personas: PersonaDeLaCuotaMinimaDto[];
}

interface Opciones {
  vista: VistaDeMontos;
  completo: boolean;
  parcial: boolean;
}

/** La suspensión del IGSS indica la salud de la persona: solo la lee quien puede ver las ausencias. */
const motivosVisibles = (motivos: MotivoDeRevision[], { verNovedades }: VistaDeMontos): MotivoDeRevision[] =>
  verNovedades ? motivos : motivos.filter((motivo) => motivo !== 'suspension_en_el_mes');

export function proyectarCuotaMinima(personas: readonly AjusteDePersona[], opciones: Opciones): CuotaMinimaDto {
  const { vista, completo, parcial } = opciones;
  const texto = (centavos: number) => (vista.verMontos ? deCentavos(centavos) : null);
  const { ajusteCentavos, ajusteMaximoCentavos } = totalesDelEstimado(personas);
  const conCifras = completo || parcial;
  return {
    completo,
    parcial,
    ajuste: conCifras ? texto(ajusteCentavos) : null,
    podriaPedirMas: conCifras && !parcial ? texto(ajusteMaximoCentavos - ajusteCentavos) : null,
    personas: personas.map((persona) => ({
      trabajadorId: persona.trabajadorId,
      nombre: persona.nombre,
      salario: texto(persona.salarioCentavos),
      base: persona.calculado ? texto(persona.baseCentavos) : null,
      diasDeRelacion: persona.diasDeRelacion,
      diasDelPeriodo: persona.diasDelPeriodo,
      calculado: persona.calculado,
      ajuste: persona.calculado ? texto(persona.ajusteCentavos) : null,
      podriaPedirMas:
        persona.calculado && !parcial ? texto(persona.ajusteMaximoCentavos - persona.ajusteCentavos) : null,
      revisar: motivosVisibles(persona.revisar, vista),
    })),
  };
}
