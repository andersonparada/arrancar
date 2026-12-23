import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { PropuestaDeCostoManualDto } from '../../dto/costo.dto.js';
import type { DependenciasDeCostos } from './dependencias-de-costos.js';

interface Pedido {
  activoId: string;
  claseDeCosto: string;
}

export class ProponerCostoManual {
  constructor(private readonly dependencias: DependenciasDeCostos) {}

  /** Lo que pide la ventana de un costo manual en este activo y lo que conviene proponer. */
  ejecutar(operador: Operador, { activoId, claseDeCosto }: Pedido): Promise<PropuestaDeCostoManualDto> {
    const { unidadDeTrabajo, repositorio, preferencias, inicioContable, conceptos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const activo = await repositorio.buscar(Identificador.desde(activoId));
      if (!activo) throw new RecursoNoEncontrado('El activo');
      const esDeControl = activo.instantanea().tipoDeRegistro === 'bien_de_control';
      return {
        procedenciaPropuesta: await preferencias.procedenciaPropuesta(operador),
        pideConcepto: esDeControl && (await inicioContable.obtener(operador)) !== null,
        conceptoPropuestoId: esDeControl ? await conceptos.propuestoParaClase(claseDeCosto) : null,
        conceptos: esDeControl ? await conceptos.ofrecidos() : [],
      };
    });
  }
}
