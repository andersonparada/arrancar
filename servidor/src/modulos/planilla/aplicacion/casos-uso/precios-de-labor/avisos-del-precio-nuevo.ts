import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AVISO_DE_REBAJA_SIN_ACUERDO, avisoDelMinimo, type AvisoDeLabor } from '../../../dominio/avisos-de-precio.js';
import type { FormaDeLabor } from '../../../dominio/forma-de-labor.js';
import type { Labor } from '../../../dominio/labor.js';
import type { SolicitudDePrecio } from '../../dto/labor.dto.js';
import type { DependenciasDePrecios } from './dependencias-de-precios.js';

export interface PrecioPuesto {
  labor: Labor;
  forma: FormaDeLabor;
  solicitud: SolicitudDePrecio;
  esRebaja: boolean;
}

async function delMinimo(
  { minimos, localidades, reloj }: DependenciasDePrecios,
  operador: Operador,
  { labor, forma, solicitud }: PrecioPuesto,
): Promise<AvisoDeLabor | null> {
  const hoy = await reloj.hoy(operador);
  const donde = (await localidades.visibles()).filter((l) =>
    solicitud.localidadId === null ? l.activo : l.id === solicitud.localidadId,
  );
  const minimoDiario = await minimos.diario({
    actividad: labor.instantanea().actividad,
    departamentos: donde.map((l) => l.departamentoCodigo),
    fecha: solicitud.vigenteDesde > hoy ? solicitud.vigenteDesde : hoy,
  });
  if (minimoDiario === null) return null;
  return avisoDelMinimo({ ...forma.instantanea(), precio: solicitud.precio, minimoDiario });
}

/** Lo que conviene saber del precio que se acaba de poner; nada de esto lo impide. */
export async function avisosDelPrecioNuevo(
  dependencias: DependenciasDePrecios,
  operador: Operador,
  puesto: PrecioPuesto,
): Promise<AvisoDeLabor[]> {
  const sinAcuerdo = puesto.esRebaja && puesto.solicitud.acuerdoFirmadoEn === null;
  const avisos = [await delMinimo(dependencias, operador, puesto), sinAcuerdo ? AVISO_DE_REBAJA_SIN_ACUERDO : null];
  return avisos.filter((aviso): aviso is AvisoDeLabor => aviso !== null);
}
