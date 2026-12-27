import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavosEnteros } from '../../../dominio/decimales.js';
import { LineaNoRecibible } from '../../../dominio/errores-de-recepcion.js';
import { esNotaDeCredito, pendienteDeLinea, type LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import { causasDelResto, esResto } from '../../../dominio/resto.js';
import type { LineaCompensableDto, OpcionesDeLaLineaDto } from '../../dto/restos.dto.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';

const compensable = (linea: LineaDeCompra, nota: LineaDeCompra): LineaCompensableDto => {
  const [pendiente, deLaNota] = [pendienteDeLinea(linea), pendienteDeLinea(nota)];
  return {
    lineaId: linea.lineaId,
    documento: linea.documento,
    numeroDeLinea: linea.numeroDeLinea,
    descripcion: linea.descripcion ?? null,
    pendiente: deCentavosEnteros(pendiente),
    propuesta: deCentavosEnteros(pendiente < deLaNota ? pendiente : deLaNota),
  };
};

export class VerOpcionesDeLaLinea {
  constructor(private readonly dependencias: DependenciasDeRecepciones) {}

  /**
   * Lo que «Aplicar la nota» y «Descartar el resto» pueden ofrecer: si hay entradas que devolver o rebajar, qué líneas
   * de la factura cubre la nota y con qué causas se descarta el resto.
   * @throws LineaNoRecibible si la línea no existe o su documento está anulado.
   */
  ejecutar(operador: Operador, lineaId: string): Promise<OpcionesDeLaLineaDto> {
    const { unidadDeTrabajo, lineas, recepciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const [linea] = await lineas.buscar([lineaId]);
      if (!linea?.documentoVigente) throw new LineaNoRecibible();
      const factura = esNotaDeCredito(linea) ? linea.documentoAfectadoId : linea.documentoId;
      const entradas = factura ? await recepciones.entradasDeLaFactura(factura) : [];
      return {
        lineaId,
        conEntradas: entradas.length > 0,
        compensables: await this.compensables(linea),
        resto: await this.resto(operador, linea),
      };
    });
  }

  private async compensables(nota: LineaDeCompra): Promise<LineaCompensableDto[]> {
    const { lineas, recepciones } = this.dependencias;
    const conPendiente = !nota.descartada && pendienteDeLinea(nota) > 0n;
    if (!esNotaDeCredito(nota) || !nota.documentoAfectadoId || !conPendiente) return [];
    const ids = await recepciones.lineasMarcadas(nota.documentoAfectadoId);
    const deLaFactura = await lineas.buscar(ids);
    return deLaFactura
      .filter((linea) => !linea.descartada && pendienteDeLinea(linea) > 0n)
      .sort((a, b) => a.numeroDeLinea - b.numeroDeLinea)
      .map((linea) => compensable(linea, nota));
  }

  private async resto(operador: Operador, linea: LineaDeCompra): Promise<OpcionesDeLaLineaDto['resto']> {
    const { cargaInicial, politicaDelDescarte } = this.dependencias;
    if (linea.descartada || !esResto(linea) || pendienteDeLinea(linea) <= 0n) return null;
    const { fechaDeInicio } = await cargaInicial.obtener(operador);
    const causas = causasDelResto(linea, fechaDeInicio);
    const marcada = await politicaDelDescarte.causaDelResto(operador);
    const propuesta = marcada !== 'ninguna' && causas.includes(marcada) ? marcada : 'ninguna';
    return { causas, propuesta, monto: deCentavosEnteros(pendienteDeLinea(linea)) };
  }
}
