import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DiaEscrito } from '../../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import type { PermisosDelDia, SolicitudDeDia } from '../../dto/dia-de-cuadrilla.dto.js';
import { darDeAltaALasNuevas } from '../jornadas-de-cuadrilla/altas-del-reparto.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import type { CuadrillaDelDia } from './revisar-el-dia.js';

/** El día con la ficha de cada quien, y quiénes la estrenan con él. */
export interface DiaConFichas {
  escrito: DiaEscrito;
  altas: Set<string>;
  posiblesDuplicados: string[];
}

interface DatosDeLasFichas {
  solicitud: SolicitudDeDia;
  cuadrilla: CuadrillaDelDia;
  permisos: PermisosDelDia;
}

/** Da de alta, en la misma transacción y con las reglas del alta rápida, a quienes llegaron sin ficha (§9.1). */
export async function fichasDelDia(
  dependencias: DependenciasDeDias,
  operador: Operador,
  { solicitud, cuadrilla, permisos }: DatosDeLasFichas,
): Promise<DiaConFichas> {
  const { fecha } = solicitud;
  const datos = { asistentes: solicitud.personas, cuadrilla, fecha, permisos };
  const personas = await darDeAltaALasNuevas(dependencias, operador, datos);
  const escrito = {
    ...solicitud,
    personas: personas.map(({ personaNueva, primerDia, motivoDelPrimerDia, altaEnElReparto, ...persona }) => persona),
  };
  return {
    escrito,
    altas: new Set(personas.filter((p) => p.altaEnElReparto).map((p) => p.trabajadorId)),
    posiblesDuplicados: personas.filter((p) => p.posibleDuplicado).map((p) => p.trabajadorId),
  };
}
