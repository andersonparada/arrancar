import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { desplazarMes, mesesEntre } from '../../../dominio/meses.js';
import { exigirCupoDeRenglones, Presupuesto } from '../../../dominio/presupuesto.js';
import { Renglon } from '../../../dominio/renglon.js';
import type { CopiaDePresupuestoDto, SolicitudDeCopia } from '../../dto/presupuesto.dto.js';
import type { RenglonConVigente } from '../../puertos/repositorio-renglones.js';
import { presupuestoExistente, type DependenciasDePresupuestos } from './dependencias-de-presupuestos.js';

/** Lo que se anuló con una reducción no pasa, ni lo de un rubro que ya no se usa. */
const seCopia = ({ renglon, rubroActivo, vigenteEnCentavos }: RenglonConVigente) =>
  rubroActivo && (vigenteEnCentavos > 0 || renglon.instantanea().montoCentavos === 0);

function copiaDe(origen: Presupuesto, copia: Presupuesto, renglones: readonly RenglonConVigente[]): Renglon[] {
  const meses = mesesEntre(origen.instantanea().mesInicial, copia.instantanea().mesInicial);
  const contexto = { empresaId: copia.instantanea().empresaId, presupuestoId: copia.id.valor };
  return renglones.map(({ renglon, vigenteEnCentavos }) => {
    const datos = renglon.datosParaCopiar(vigenteEnCentavos);
    return Renglon.crear(contexto, { ...datos, mes: desplazarMes(datos.mes, meses) });
  });
}

export class CopiarPresupuesto {
  constructor(private readonly dependencias: DependenciasDePresupuestos) {}

  /**
   * Un borrador nuevo con lo vigente del origen, corrido a partir del mes inicial pedido (Prototype).
   * @throws RecursoNoEncontrado si el origen no existe o no es de la empresa.
   */
  ejecutar(
    operador: Operador,
    { presupuestoId, solicitud }: { presupuestoId: string; solicitud: SolicitudDeCopia },
  ): Promise<CopiaDePresupuestoDto> {
    const { unidadDeTrabajo, repositorio, renglones, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const origen = await presupuestoExistente(repositorio, presupuestoId);
      const copia = Presupuesto.crear(Identificador.desde(operador.empresaId), {
        ...solicitud,
        meses: origen.instantanea().meses,
      });
      const todos = await renglones.dePresupuesto(presupuestoId);
      const elegidos = todos.filter(seCopia);
      exigirCupoDeRenglones(0, elegidos.length);
      await repositorio.agregar(copia);
      await renglones.agregar(copiaDe(origen, copia, elegidos));
      return { presupuesto: await consultas.obtener(copia.id.valor), omitidos: todos.length - elegidos.length };
    });
  }
}
