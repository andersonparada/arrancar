import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { PorCompletarDto } from '../../dto/bandeja.dto.js';
import type { CostoPorCompletar, DescartePorCompletar } from '../../puertos/consultas-por-completar.js';
import type { DependenciasDeBandeja } from './dependencias-de-bandeja.js';

const NADA: PorCompletarDto = { descartes: [], costos: [], conceptos: [] };

export class ListarPorCompletar {
  constructor(private readonly dependencias: DependenciasDeBandeja) {}

  /** Las salidas de la puente sin concepto o causa; vacía sin Contabilidad activa. */
  ejecutar(operador: Operador): Promise<PorCompletarDto> {
    const { unidadDeTrabajo, inicioContable, porCompletar, conceptos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!(await inicioContable.obtener(operador))) return NADA;
      const descartes = await porCompletar.descartes();
      const costos = await porCompletar.costos();
      return {
        descartes: await this.descartes(operador, descartes),
        costos: await this.costos(costos),
        conceptos: descartes.length + costos.length > 0 ? await conceptos.ofrecidos() : [],
      };
    });
  }

  private async descartes(operador: Operador, filas: DescartePorCompletar[]): Promise<PorCompletarDto['descartes']> {
    const { cargaInicial, preferencias, conceptos } = this.dependencias;
    const { fechaDeInicio } = await cargaInicial.obtener(operador);
    const causaPropuesta = await preferencias.causaPropuesta(operador);
    const lista: PorCompletarDto['descartes'] = [];
    for (const { costoCentavos, conceptoDeCompraId, causa, ...fila } of filas) {
      const conCausa = !causa && fechaDeInicio !== null && fila.fechaEmision < fechaDeInicio;
      lista.push({
        ...fila,
        monto: deCentavos(costoCentavos),
        pideCausa: conCausa,
        causaPropuesta: conCausa ? causaPropuesta : null,
        conceptoPropuestoId: await conceptos.propuestoParaCompra(conceptoDeCompraId),
      });
    }
    return lista;
  }

  private async costos(filas: CostoPorCompletar[]): Promise<PorCompletarDto['costos']> {
    const { conceptos } = this.dependencias;
    const lista: PorCompletarDto['costos'] = [];
    for (const { montoCentavos, claseDeCosto, conceptoDeCompraId, ...fila } of filas) {
      const conceptoPropuestoId = conceptoDeCompraId
        ? await conceptos.propuestoParaCompra(conceptoDeCompraId)
        : await conceptos.propuestoParaClase(claseDeCosto);
      lista.push({ ...fila, monto: deCentavos(montoCentavos), conceptoPropuestoId });
    }
    return lista;
  }
}
