import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CargoPorCompensar } from '../../../../core/contratos/cuentas-por-pagar-compensaciones.contratos.js';
import { etiquetaDe } from '../../../dominio/documento-por-pagar.js';
import { puedeFaltarLaRetencion } from '../../../dominio/retencion-por-confirmar.js';
import type { FilaDeDocumento } from '../../puertos/puertos-de-consultas.js';
import { saldoDeLaFila } from '../aplicaciones/dependencias-de-aplicaciones.js';
import type { DependenciasDePagarConCompensacion } from './dependencias-de-compensacion.js';

type Dependencias = Pick<
  DependenciasDePagarConCompensacion,
  'unidadDeTrabajo' | 'consultas' | 'empresaQueRetiene' | 'reloj'
>;

const cargoPorCompensar = (fila: FilaDeDocumento, retiene: boolean): CargoPorCompensar => ({
  cargoId: fila.documento.id,
  etiqueta: etiquetaDe(fila.documento),
  fechaEmision: fila.documento.fechaEmision,
  vencimiento: fila.documento.vencimiento,
  saldoCentavos: saldoDeLaFila(fila),
  autorizado: fila.documento.estado === 'autorizado',
  preguntarRetencion: puedeFaltarLaRetencion(fila.documento, retiene),
});

/** Lo que se le debe al proveedor en quetzales, del documento más viejo al más nuevo; lo no autorizado, señalado. */
export class ListarCargosParaCompensar {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, { proveedorId }: { proveedorId: string }): Promise<CargoPorCompensar[]> {
    const { unidadDeTrabajo, consultas, empresaQueRetiene, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const retiene = await empresaQueRetiene.en(await reloj.hoy(operador));
      const filas = await consultas.cargosConSaldoDe(proveedorId);
      return filas
        .filter(({ documento }) => documento.moneda === 'GTQ')
        .map((fila) => cargoPorCompensar(fila, retiene))
        .filter(({ saldoCentavos }) => saldoCentavos > 0)
        .sort((a, b) => a.fechaEmision.localeCompare(b.fechaEmision) || a.cargoId.localeCompare(b.cargoId));
    });
  }
}
