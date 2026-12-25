import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { lineasDeCostoDePlanilla } from '../../../dominio/costo-de-planilla.js';
import { CostoDePlanillaReclasificado } from '../../../dominio/eventos.js';
import type { FechasAbiertas } from '../../puertos/asignaciones.js';
import type { CostoEnVariacion, CostosDePlanilla } from '../../puertos/costos-de-planilla.js';
import type { AuxiliarDeCostos } from '../../puertos/labores.js';

export interface DependenciasDeManoDeObra {
  costosDePlanilla: Pick<CostosDePlanilla, 'enVariacion' | 'labor'>;
  auxiliar: Pick<AuxiliarDeCostos, 'agregar'>;
  fechas: FechasAbiertas;
}

export interface ManoDeObraDevuelta {
  planillaId: string;
  montoCentavos: number;
}

/** Con su fecha o, con ese mes cerrado, el primer día abierto. */
async function alAuxiliar(
  { costosDePlanilla, auxiliar, fechas }: DependenciasDeManoDeObra,
  { operador, ciclo }: { operador: Operador; ciclo: Ciclo },
  pendiente: CostoEnVariacion,
): Promise<string> {
  const fecha = (await fechas.primerDiaAbierto(operador, pendiente.fecha)) ?? pendiente.fecha;
  const { rubroId, parcelaId } = await costosDePlanilla.labor(pendiente.laborId);
  const { localidadId, fechaDelHecho, montoCentavos, esReversa, cargoId } = pendiente;
  const fila = { empresaId: operador.empresaId, cicloId: ciclo.id.valor, localidadId, fecha, fechaDelHecho };
  const origen = { origen: 'planilla' as const, origenId: cargoId, esReversa };
  await auxiliar.agregar({ ...fila, ...origen, rubroId, parcelaId, montoCentavos });
  return fecha;
}

/** Un evento por fecha, con lo que sale de la variación hacia «en proceso» de la siembra. */
function eventosDe(
  empresaId: string,
  ciclo: Ciclo,
  devueltas: ReadonlyArray<{ fecha: string; pendiente: CostoEnVariacion }>,
): EventoDominio[] {
  const { cultivoId, clase } = ciclo.instantanea();
  return [...new Set(devueltas.map(({ fecha }) => fecha))].flatMap((fecha) => {
    const lineas = lineasDeCostoDePlanilla(
      devueltas
        .filter((devuelta) => devuelta.fecha === fecha)
        .map(({ pendiente: { localidadId, montoCentavos } }) => ({
          ...{ localidadId, cultivoId, claseDeCiclo: clase },
          ...{ aBolsa: false, montoCentavos },
        })),
    );
    const datos = { empresaId, fecha, reclasificacionId: Identificador.nuevo().valor, lineas };
    return lineas.length > 0 ? [new CostoDePlanillaReclasificado(datos)] : [];
  });
}

/**
 * La mano de obra que llegó con la siembra cerrada entra a su auxiliar al reabrirla, para que el siguiente cierre la
 * lleve a lo cosechado.
 */
export async function devolverLaManoDeObra(
  dependencias: DependenciasDeManoDeObra,
  operador: Operador,
  ciclo: Ciclo,
): Promise<{ manoDeObra: ManoDeObraDevuelta[]; eventos: EventoDominio[] }> {
  const devueltas: { fecha: string; pendiente: CostoEnVariacion }[] = [];
  for (const pendiente of await dependencias.costosDePlanilla.enVariacion(ciclo.id.valor)) {
    devueltas.push({ pendiente, fecha: await alAuxiliar(dependencias, { operador, ciclo }, pendiente) });
  }
  return {
    manoDeObra: devueltas.map(({ pendiente: { planillaId, montoCentavos } }) => ({ planillaId, montoCentavos })),
    eventos: eventosDe(operador.empresaId, ciclo, devueltas),
  };
}
