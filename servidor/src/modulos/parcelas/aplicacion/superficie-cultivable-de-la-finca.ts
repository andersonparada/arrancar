import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { avisoDeDivisionesDeMas, type UnidadParaMostrar } from '../dominio/aviso-de-divisiones.js';
import { superficieCultivable } from '../dominio/superficie-cultivable.js';
import type { ConfiguracionDeParcelas } from './puertos/configuracion-y-avisos.js';
import type { LecturaDelArbolDeSuperficie } from './puertos/superficie-cultivable.js';

export interface DependenciasDeSuperficie {
  arbolDeSuperficie: LecturaDelArbolDeSuperficie;
  configuracion: Pick<ConfiguracionDeParcelas, 'factores' | 'varasPorLadoDeCuerda' | 'unidadParaMostrar'>;
}

export interface SuperficieDeLaFinca {
  centesimas: number;
  avisos: Array<{ madreId: string; mensaje: string }>;
}

async function unidadDe(
  configuracion: DependenciasDeSuperficie['configuracion'],
  operador: Operador,
): Promise<UnidadParaMostrar> {
  const [unidad, factores, varasPorLadoDeCuerda] = await Promise.all([
    configuracion.unidadParaMostrar(operador),
    configuracion.factores(operador),
    configuracion.varasPorLadoDeCuerda(operador),
  ]);
  return { unidad, factores, varasPorLadoDeCuerda };
}

/** La superficie cultivable de una localidad en una fecha, con los terrenos cuyas divisiones miden de más. */
export async function superficieDeLaFinca(
  { arbolDeSuperficie, configuracion }: DependenciasDeSuperficie,
  operador: Operador,
  { localidadId, fecha }: { localidadId: string; fecha: string },
): Promise<SuperficieDeLaFinca> {
  const { centesimas, divisionesDeMas } = superficieCultivable(await arbolDeSuperficie.enFecha(localidadId, fecha));
  if (divisionesDeMas.length === 0) return { centesimas, avisos: [] };
  const unidad = await unidadDe(configuracion, operador);
  const avisos = divisionesDeMas.flatMap((deMas) => {
    const mensaje = avisoDeDivisionesDeMas(deMas, unidad);
    return mensaje === null ? [] : [{ madreId: deMas.madreId, mensaje }];
  });
  return { centesimas, avisos };
}
