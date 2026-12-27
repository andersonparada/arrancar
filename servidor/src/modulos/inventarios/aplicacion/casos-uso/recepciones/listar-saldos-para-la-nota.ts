import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavosEnteros, deDiezmilesimas } from '../../../dominio/decimales.js';
import { LineaNoRecibible } from '../../../dominio/errores-de-recepcion.js';
import { exigirNotaSobreSaldos } from '../../../dominio/linea-de-compra.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { RenglonDeSaldoDeLaNotaDto } from '../../dto/notas.dto.js';
import type { RenglonDeSaldoParaNota } from '../../puertos/consultas-de-saldos-para-notas.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';

type Lectura = Pick<DependenciasDeRecepciones, 'unidadDeTrabajo' | 'lineas' | 'saldosParaNotas'>;

const aDto = (renglon: RenglonDeSaldoParaNota, { verCostos }: VistaDelKardex): RenglonDeSaldoDeLaNotaDto => ({
  movimientoId: renglon.movimientoId,
  articuloNombre: renglon.articuloNombre,
  articuloCodigo: renglon.articuloCodigo,
  unidadBaseNombre: renglon.unidadBaseNombre,
  loteCodigo: renglon.loteCodigo,
  bodegaId: renglon.bodegaId,
  bodegaNombre: renglon.bodegaNombre,
  fecha: renglon.fecha,
  quedan: deDiezmilesimas(renglon.cantidad - renglon.devuelta),
  costo: verCostos ? deCentavosEnteros(renglon.costoCentavos) : null,
});

export class ListarSaldosParaLaNota {
  constructor(private readonly dependencias: Lectura) {}

  /**
   * Los renglones de saldo inicial de las bodegas que ve el usuario, para elegir a cuáles se aplica la nota: el sistema
   * no puede saberlo (INV-5e).
   * @throws LineaNoRecibible si la línea no es de una nota cuya factura esté en el saldo inicial.
   */
  ejecutar(operador: Operador, lineaId: string, vista: VistaDelKardex): Promise<RenglonDeSaldoDeLaNotaDto[]> {
    const { unidadDeTrabajo, lineas, saldosParaNotas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const [nota] = await lineas.buscar([lineaId]);
      if (!nota) throw new LineaNoRecibible();
      exigirNotaSobreSaldos(nota);
      return (await saldosParaNotas.renglones()).map((renglon) => aDto(renglon, vista));
    });
  }
}
