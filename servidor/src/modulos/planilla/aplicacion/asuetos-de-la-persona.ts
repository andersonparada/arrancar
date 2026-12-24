import { unoPorUno } from '../../core/compartido/aplicacion/concurrencia.js';
import type { AsuetoDePlanilla } from '../dominio/asuetos-de-planilla.js';
import { asuetosDeLaPersona } from '../dominio/asuetos-por-fiesta-local.js';
import { tramoDeLaFecha } from '../dominio/calculo/contexto.js';
import type { AsuetoDeCalculo } from '../dominio/calculo/entrada.js';
import { DIAS_PREVIOS, sumarDias, type Periodo } from '../dominio/periodos-de-planilla.js';
import type { MinimosPorFecha } from './minimos-por-fecha.js';
import type { FiestaDeLaLocalidad, PersonaParaCalcular } from './puertos/puertos-de-calculo.js';

/**
 * El período con los días previos que el cálculo lee: la semana que cruza dos planillas y los permisos de varios días que
 * empezaron antes, que no gastan en un asueto.
 */
export const conLosDiasPrevios = ({ desde, hasta }: Periodo): Periodo => ({
  desde: sumarDias(desde, -DIAS_PREVIOS),
  hasta,
});

interface FuentesDeAsuetos {
  deLey: readonly AsuetoDePlanilla[];
  fiestas: readonly FiestaDeLaLocalidad[];
  periodo: Periodo;
  minimos: Pick<MinimosPorFecha, 'de'>;
}

/**
 * Los asuetos de ley (los del 10 de mayo, solo si es madre) y los de la fiesta de su localidad, del período y de los días
 * previos, cada uno con el salario mínimo de su fecha según la actividad de la condición y su departamento.
 */
export async function asuetosConMinimo(
  persona: PersonaParaCalcular,
  { deLey, fiestas, periodo, minimos }: FuentesDeAsuetos,
): Promise<AsuetoDeCalculo[]> {
  const asuetos = asuetosDeLaPersona(deLey, {
    fiestas: fiestas.filter(({ localidadId }) => localidadId === persona.localidadId),
    periodo: conLosDiasPrevios(periodo),
    esMadre: persona.trabajador.esMadre,
  });
  return unoPorUno(asuetos, async (asueto) => {
    const actividad = tramoDeLaFecha(persona.tramos, asueto.fecha)?.condicion.actividad;
    const minimo = await minimos.de({ actividad, departamento: persona.departamentoCodigo, fecha: asueto.fecha });
    return { ...asueto, minimoDiario: minimo?.diario ?? null };
  });
}
