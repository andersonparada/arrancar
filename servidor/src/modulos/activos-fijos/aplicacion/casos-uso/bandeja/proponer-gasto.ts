import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { pideCausa, pideConcepto } from '../../../dominio/clasificacion-de-salida.js';
import { LineaNoCapitalizable } from '../../../dominio/errores-de-costo.js';
import type { PropuestaDeGastoDto } from '../../dto/bandeja.dto.js';
import type { DependenciasDeBandeja } from './dependencias-de-bandeja.js';
import { situacionDe } from './situacion-de-salida.js';

export class ProponerGastoDeLinea {
  constructor(private readonly dependencias: DependenciasDeBandeja) {}

  /**
   * Qué pide la ventana de descarte (o la de un bien de control) para una línea, con lo que conviene proponer.
   * @throws LineaNoCapitalizable si la línea no existe.
   */
  ejecutar(operador: Operador, lineaId: string): Promise<PropuestaDeGastoDto> {
    const { unidadDeTrabajo, lineas, conceptos, preferencias } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const [linea] = await lineas.buscar([lineaId]);
      if (!linea) throw new LineaNoCapitalizable('La línea no existe en el libro de compras de la empresa.');
      const situacion = await situacionDe(this.dependencias, operador, linea);
      const conCausa = pideCausa(situacion);
      const causaPropuesta = conCausa ? await preferencias.causaPropuesta(operador) : null;
      return {
        pideCausa: conCausa,
        causaPropuesta,
        pideConcepto: pideConcepto(situacion, null),
        conceptoPropuestoId: await conceptos.propuestoParaCompra(linea.conceptoId),
        conceptos: await conceptos.ofrecidos(),
      };
    });
  }
}
