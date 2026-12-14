import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CondicionDto, TrabajadorDto } from '../../dto/trabajador.dto.js';
import { proyectarTrabajador } from '../../proyector-de-trabajadores.js';
import type { DependenciasDeTrabajadores } from './dependencias-de-trabajadores.js';

/** Una persona lista para Excel: la ficha con la cuenta enmascarada y el puesto y salario de su condición actual. */
export interface TrabajadorParaExcel extends TrabajadorDto {
  grupoNombre: string | null;
  localidadNombre: string | null;
  puestoNombre: string | null;
  salarioBase: string | null;
  unidadDelSalario: string | null;
}

/** La condición que rige hoy: la más reciente que no se cerró. */
const condicionActual = (condiciones: CondicionDto[]) =>
  condiciones.find((condicion) => condicion.vigenteHasta === null) ?? condiciones[0];

/** Los nombres con que se escriben el grupo de pago y la localidad en Excel. */
export interface NombresParaExcel {
  grupos(): Promise<Array<{ id: string; nombre: string }>>;
  localidades(): Promise<Array<{ id: string; nombre: string }>>;
}

const nombreDe = (opciones: Array<{ id: string; nombre: string }>, id: string | null) =>
  opciones.find((opcion) => opcion.id === id)?.nombre ?? null;

export class ListarTrabajadoresParaExcel {
  constructor(
    private readonly dependencias: Pick<DependenciasDeTrabajadores, 'unidadDeTrabajo' | 'consultas'> & {
      nombres: NombresParaExcel;
    },
  ) {}

  /**
   * Los trabajadores que el usuario ve, para llevarlos a Excel: la cuenta bancaria siempre enmascarada (S9.5) y el
   * salario de la condición actual. Quien lo llama exige `planilla.montos.ver`.
   */
  ejecutar(operador: Operador): Promise<TrabajadorParaExcel[]> {
    const { unidadDeTrabajo, consultas, nombres } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const [grupos, localidades] = [await nombres.grupos(), await nombres.localidades()];
      const filas: TrabajadorParaExcel[] = [];
      for (const trabajador of await consultas.listar({})) {
        const actual = condicionActual(await consultas.condicionesDe(trabajador.id));
        filas.push({
          ...proyectarTrabajador(trabajador, { verCuenta: false }),
          grupoNombre: nombreDe(grupos, trabajador.grupoDePagoId),
          localidadNombre: nombreDe(localidades, trabajador.localidadId),
          puestoNombre: actual?.nombreDelPuesto ?? null,
          salarioBase: actual?.salarioBase ?? null,
          unidadDelSalario: actual?.unidadDelSalario ?? null,
        });
      }
      return filas;
    });
  }
}
