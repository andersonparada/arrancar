import type { DestinoDeLabor } from '../datos-de-labor.js';
import type { DestinoDelCosto } from '../datos-de-puesto.js';
import type { DestinoDeLaPersona, DestinoDeUnaParte, TarjetaParaRepartir } from './tipos.js';

export const destinoDeLaPersona = ({
  destino,
  localidadId,
  departamentoId,
}: DestinoDeLaPersona): DestinoDeUnaParte => ({
  tarjetaId: null,
  destino,
  localidadDeDestinoId: localidadId,
  departamentoId,
  moduloDeRubro: null,
});

/** El trabajo común del campo se contabiliza como producción hasta que Cultivos lo reparta (PL-11b). */
const destinoDeLaLabor = (labor: DestinoDeLabor | null, persona: DestinoDelCosto): DestinoDelCosto => {
  if (labor === null) return persona;
  return labor === 'comun_del_campo' ? 'produccion' : labor;
};

/**
 * Toda tarjeta de siembra es de producción, sin mirar el destino de la persona ni el de la labor, y la asigna Cultivos si
 * está activo. El departamento de la persona solo vale en su misma finca.
 */
export function destinoDeLaTarjeta(
  tarjeta: TarjetaParaRepartir,
  { persona, conCultivos }: { persona: DestinoDeLaPersona; conCultivos: boolean },
): DestinoDeUnaParte {
  const { enSiembra, localidadId } = tarjeta;
  return {
    tarjetaId: tarjeta.tarjetaId,
    destino: enSiembra ? 'produccion' : destinoDeLaLabor(tarjeta.destinoDeLaLabor, persona.destino),
    localidadDeDestinoId: localidadId,
    departamentoId: localidadId === persona.localidadId ? persona.departamentoId : null,
    moduloDeRubro: enSiembra && conCultivos ? 'cultivos' : null,
  };
}
