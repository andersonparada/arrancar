import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavosEnteros } from '../../../dominio/decimales.js';
import { esCompraAnterior } from '../../../dominio/linea-de-compra.js';
import type { DescartadasDto, FiltrosDeDescartadas, LineaDescartadaDto } from '../../dto/descartadas.dto.js';
import type { FilaDescartada } from '../../puertos/consultas-de-descartadas.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';

function lineaDescartada(
  { costoCentavos, montoCentavos, quitoLaMarca, ...fila }: FilaDescartada,
  fechaDeInicio: string | null,
): LineaDescartadaDto {
  return {
    ...fila,
    costo: deCentavosEnteros(costoCentavos),
    monto: montoCentavos === null ? null : deCentavosEnteros(montoCentavos),
    sinCausa: quitoLaMarca && fila.causa === null && esCompraAnterior(fila, fechaDeInicio),
  };
}

type Lectura = Pick<DependenciasDeRecepciones, 'unidadDeTrabajo' | 'descartadas' | 'cargaInicial'>;

export class ListarDescartadas {
  constructor(private readonly dependencias: Lectura) {}

  /** Lo descartado de la bandeja, por páginas, con los filtros de emisión y proveedor (INV-5d). */
  ejecutar(operador: Operador, filtros: FiltrosDeDescartadas): Promise<DescartadasDto> {
    const { unidadDeTrabajo, descartadas, cargaInicial } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { filas, total } = await descartadas.listar(filtros);
      const { fechaDeInicio } = await cargaInicial.obtener(operador);
      return {
        lineas: filas.map((fila) => lineaDescartada(fila, fechaDeInicio)),
        total,
        pagina: filtros.pagina,
        limite: filtros.limite,
        proveedores: await descartadas.proveedores(),
      };
    });
  }
}
