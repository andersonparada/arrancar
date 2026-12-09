import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { conceptosDeSistemaDelPuesto } from '../../../dominio/conceptos-de-sistema-del-puesto.js';
import type { TipoDePago } from '../../../dominio/datos-de-puesto.js';
import type { PropuestaDePuesto } from '../../dto/puesto.dto.js';
import type { DependenciasDePuestos } from './dependencias-de-puestos.js';

/** Lo que el formulario propone al elegir el tipo de pago (dictamen §22, D22-9 y D22-10). */
const PROPUESTA_POR_TIPO: Record<TipoDePago, Pick<PropuestaDePuesto, 'claseDeTrabajo' | 'tipoDeContrato'>> = {
  sueldo: { claseDeTrabajo: null, tipoDeContrato: 'indefinido' },
  jornal: { claseDeTrabajo: 'manual', tipoDeContrato: 'obra_determinada' },
  destajo: { claseDeTrabajo: 'manual', tipoDeContrato: 'obra_determinada' },
  mixto: { claseDeTrabajo: 'manual', tipoDeContrato: 'obra_determinada' },
};

export class ProponerPuesto {
  constructor(private readonly dependencias: Pick<DependenciasDePuestos, 'unidadDeTrabajo' | 'preparador'>) {}

  /**
   * Los conceptos de oficio, la clase de trabajo, el contrato y lo que el motor agrega solo, según cómo se paga. Con
   * jornal, destajo o mixto se propone trabajo manual por temporada; con sueldo, contrato indefinido (la clase de
   * trabajo del sueldo depende del puesto: se propone intelectual y el usuario la corrige).
   */
  ejecutar(operador: Operador, tipoDePago: TipoDePago): Promise<PropuestaDePuesto> {
    const { unidadDeTrabajo, preparador } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conceptos = await preparador.propuestaDeConceptos(operador, tipoDePago);
      return {
        ...PROPUESTA_POR_TIPO[tipoDePago],
        conceptos: conceptos.map(({ id, codigo, nombre, formaDeCalculo }) => ({
          conceptoId: id,
          codigo,
          nombre,
          formaDeCalculo,
          valor: null,
          cantidad: null,
        })),
        conceptosDeSistema: conceptosDeSistemaDelPuesto({ tipoDePago, unidadDelSalario: null }),
      };
    });
  }
}
