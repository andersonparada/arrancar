import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { CompensacionSinRecibo } from '../../../dominio/compensaciones/errores.js';
import { ajusteDto } from '../../dto/ajuste.dto.js';
import {
  cobroDto,
  lineaDeCobroDto,
  reciboDeCobroDto,
  retencionDeFichaDto,
  type CobroConDetalleDto,
  type ReciboDeCobroDto,
} from '../../dto/cobro.dto.js';
import type { ConsultasDeCobros, FilaDeCobro } from '../../puertos/puertos-de-cobros.js';

/** La fila del cobro. @throws RecursoNoEncontrado si no existe o es de otra empresa. */
export async function filaDelCobro(consultas: ConsultasDeCobros, id: string): Promise<FilaDeCobro> {
  const fila = await consultas.buscar(id);
  if (!fila) throw new RecursoNoEncontrado('El cobro');
  return fila;
}

/** El cobro con lo que aplicó y retuvo; `avisos` son los que no bloquearon su registro. */
export async function detalleDelCobro(
  consultas: ConsultasDeCobros,
  id: string,
  avisos: string[] = [],
): Promise<CobroConDetalleDto> {
  const fila = await filaDelCobro(consultas, id);
  const aplicaciones = await consultas.aplicacionesDe(id);
  const retenciones = await consultas.retencionesDe(id);
  const ajustes = await consultas.ajustesDe(id);
  return {
    ...cobroDto(fila),
    aplicaciones: aplicaciones.map(lineaDeCobroDto),
    retenciones: retenciones.map(retencionDeFichaDto),
    ajustes: ajustes.map(ajusteDto),
    avisos,
  };
}

/** El recibo del cobro para imprimirlo o reimprimirlo, como se entregó. @throws RecursoNoEncontrado, CompensacionSinRecibo */
export async function reciboDelCobro(consultas: ConsultasDeCobros, id: string): Promise<ReciboDeCobroDto> {
  const fila = await filaDelCobro(consultas, id);
  if (fila.cobro.forma === 'compensacion') throw new CompensacionSinRecibo(fila.cobro.referencia);
  const aplicaciones = await consultas.aplicacionesDe(id);
  const retenciones = await consultas.retencionesDe(id);
  const diferencias = await consultas.diferenciasDe(id);
  return reciboDeCobroDto(fila, { aplicaciones, retenciones, diferencias });
}
