import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavosEnteros } from '../../../dominio/decimales.js';
import { esCompraAnterior } from '../../../dominio/linea-de-compra.js';
import { preguntaDeCausa, type ContextoDeLaPregunta } from '../../../dominio/pregunta-de-causa.js';
import type { FiltrosDePorRecibir, LineaPorRecibirDto, PorRecibirDto } from '../../dto/por-recibir.dto.js';
import type { FilaPorRecibir } from '../../puertos/consultas-por-recibir.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';

/** Pasa la fila de la base a la línea que ve el usuario: pendiente, «anterior al inicio» y qué se pregunta. */
function lineaPorRecibir(
  { costoCentavos, recibidoCentavos, restoCentavos, ...fila }: FilaPorRecibir,
  contexto: ContextoDeLaPregunta,
): LineaPorRecibirDto {
  return {
    ...fila,
    costo: deCentavosEnteros(costoCentavos),
    recibido: deCentavosEnteros(recibidoCentavos),
    descartado: deCentavosEnteros(restoCentavos),
    pendiente: deCentavosEnteros(costoCentavos - recibidoCentavos - restoCentavos),
    anteriorALaFechaDeInicio: esCompraAnterior(fila, contexto.fechaDeInicio),
    preguntaDeCausa: preguntaDeCausa(fila, contexto),
  };
}

type Lectura = Pick<
  DependenciasDeRecepciones,
  'unidadDeTrabajo' | 'porRecibir' | 'cargaInicial' | 'politicaDelDescarte' | 'saldosIniciales'
>;

export class ListarPorRecibir {
  constructor(private readonly dependencias: Lectura) {}

  /**
   * Las líneas del libro con algo por recibir (§6.3): marcadas como inventario de documentos vigentes, sin descarte y
   * con costo pendiente, y las notas de crédito (para devolver, rebajar o descartar). Las de documentos anteriores a la
   * fecha de inicio de la empresa se marcan: si ya estaban en el saldo inicial, se descartan.
   */
  ejecutar(operador: Operador, filtros: FiltrosDePorRecibir = {}): Promise<PorRecibirDto> {
    const { unidadDeTrabajo, porRecibir } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const filas = await porRecibir.listar(filtros);
      const contexto = await this.contextoDeLaPregunta(operador);
      return { lineas: filas.map((fila) => lineaPorRecibir(fila, contexto)) };
    });
  }

  private async contextoDeLaPregunta(operador: Operador): Promise<ContextoDeLaPregunta> {
    const { cargaInicial, politicaDelDescarte, saldosIniciales } = this.dependencias;
    const { fechaDeInicio } = await cargaInicial.obtener(operador);
    return {
      fechaDeInicio,
      meses: await politicaDelDescarte.mesesParaPreguntar(operador),
      haySaldosIniciales: await saldosIniciales.haySaldosIniciales(),
    };
  }
}
