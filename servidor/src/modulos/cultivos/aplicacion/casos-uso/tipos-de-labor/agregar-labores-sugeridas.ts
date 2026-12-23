import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { LaborSugeridaDesconocida, RubroDeLaborNoDisponible } from '../../../dominio/errores-de-labores-sugeridas.js';
import { LISTAS_DE_LABORES } from '../../../dominio/labores-sugeridas.js';
import {
  nombreComparable,
  revisarLabores,
  type EstadoDeLaborSugerida,
  type LaborRevisada,
} from '../../../dominio/revision-de-labores-sugeridas.js';
import { TipoDeLabor } from '../../../dominio/tipo-de-labor.js';
import type { LaboresAgregadasDto, SolicitudDeLaboresSugeridas } from '../../dto/labores-sugeridas.dto.js';
import { SinPermisoParaPonerUnidad } from '../../errores-de-costos.js';
import { catalogoDeLabores, type DependenciasDeLaboresSugeridas } from './catalogo-para-labores-sugeridas.js';
import { tipoDeLaborExistente } from './dependencias-de-tipos-de-labor.js';

/** De los nombres pedidos, los que están en ese estado; lo que ya existe o ya tiene unidad se salta. */
function pedidas(revisadas: LaborRevisada[], nombres: string[], estado: EstadoDeLaborSugerida): LaborRevisada[] {
  const elegidas = new Set(
    nombres.map((nombre) => {
      const labor = revisadas.find((r) => nombreComparable(r.nombre) === nombreComparable(nombre));
      if (!labor) throw new LaborSugeridaDesconocida(nombre);
      return labor;
    }),
  );
  return [...elegidas].filter((labor) => labor.estado === estado);
}

function nuevaLabor(empresaId: string, labor: LaborRevisada): TipoDeLabor {
  if (!labor.rubroId) throw new RubroDeLaborNoDisponible(labor.rubro, labor.nombre);
  const { nombre, rubroId, aplicaInsumos, esCosecha, unidadSugerida } = labor;
  const datos = { nombre, rubroId, aplicaInsumos, esCosecha, unidadSugerida, esTransformacion: false, activo: true };
  return TipoDeLabor.crear(Identificador.desde(empresaId), datos);
}

/** Agrega de una sola vez lo marcado en la lista de un cultivo: todo o nada. */
export class AgregarLaboresSugeridas {
  constructor(private readonly dependencias: DependenciasDeLaboresSugeridas) {}

  /**
   * @throws SinPermisoParaPonerUnidad si pide unidades sin poder editar.
   * @throws LaborSugeridaDesconocida si un nombre no está en la lista.
   * @throws RubroDeLaborNoDisponible si falta el rubro de una labor por crear.
   */
  ejecutar(
    operador: Operador,
    solicitud: SolicitudDeLaboresSugeridas,
    { puedeEditar }: { puedeEditar: boolean },
  ): Promise<LaboresAgregadasDto> {
    if (solicitud.unidades.length > 0 && !puedeEditar) throw new SinPermisoParaPonerUnidad();
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const revisadas = await this.revisadas(operador, solicitud);
      const porCrear = pedidas(revisadas, solicitud.labores, 'nueva');
      const conUnidad = pedidas(revisadas, solicitud.unidades, 'ofrecer_unidad');
      for (const labor of porCrear) {
        await this.dependencias.repositorio.agregar(nuevaLabor(operador.empresaId, labor));
      }
      for (const labor of conUnidad) await this.ponerUnidad(labor);
      return { creadas: porCrear.map((l) => l.nombre), conUnidad: conUnidad.map((l) => l.nombre) };
    });
  }

  private async revisadas(operador: Operador, { lista }: SolicitudDeLaboresSugeridas) {
    const catalogo = await catalogoDeLabores(this.dependencias, operador);
    const { labores } = LISTAS_DE_LABORES.find(({ clave }) => clave === lista)!;
    return revisarLabores(labores, catalogo);
  }

  private async ponerUnidad({ tipoDeLaborId, unidadSugerida }: LaborRevisada): Promise<void> {
    const { repositorio } = this.dependencias;
    const tipo = await tipoDeLaborExistente(repositorio, tipoDeLaborId!);
    if (tipo.sugerirUnidad(unidadSugerida!)) await repositorio.guardar(tipo);
  }
}
