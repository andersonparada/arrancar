import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavosEnteros } from '../../../dominio/decimales.js';
import { LineaNoRecibible } from '../../../dominio/errores-de-recepcion.js';
import { esNotaDeCredito, pendienteDeLinea, type LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import { causasDelResto, esResto } from '../../../dominio/resto.js';
import type { FleteDeLaNotaDto } from '../../dto/notas.dto.js';
import type { LineaCompensableDto, OpcionesDeLaLineaDto } from '../../dto/restos.dto.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';
import { fleteDeLaNota } from './flete-de-la-nota.js';
import { fletesPorRebajar } from './sobre-de-la-nota.js';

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
    const { unidadDeTrabajo, lineas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const [linea] = await lineas.buscar([lineaId]);
      if (!linea?.documentoVigente) throw new LineaNoRecibible();
      return {
        lineaId,
        conEntradas: await this.conEntradas(linea),
        facturaEnSaldos: esNotaDeCredito(linea) && linea.facturaEnSaldos === true,
        fletes: await this.fletes(linea),
        compensables: await this.compensables(linea),
        resto: await this.resto(operador, linea),
      };
    });
  }

  private async conEntradas(linea: LineaDeCompra): Promise<boolean> {
    const factura = esNotaDeCredito(linea) ? linea.documentoAfectadoId : linea.documentoId;
    return factura !== null && (await this.dependencias.recepciones.entradasDeLaFactura(factura)).length > 0;
  }

  private async fletes(nota: LineaDeCompra): Promise<FleteDeLaNotaDto[]> {
    if (!esNotaDeCredito(nota) || nota.descartada || pendienteDeLinea(nota) <= 0n) return [];
    const fletes = await fletesPorRebajar(this.dependencias, nota);
    const lineas = await this.dependencias.lineas.buscar(fletes.map(({ lineaId }) => lineaId));
    return fletes.flatMap(({ lineaId, entradas }) => {
      const linea = lineas.find((candidata) => candidata.lineaId === lineaId);
      return linea ? [fleteDeLaNota({ linea, entradas, nota })] : [];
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
