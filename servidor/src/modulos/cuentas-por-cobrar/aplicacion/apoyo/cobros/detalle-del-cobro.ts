import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { ajusteDto } from '../../dto/ajuste.dto.js';
import { cobroDto, lineaDeCobroDto, retencionDeCobroDto, type CobroConDetalleDto } from '../../dto/cobro.dto.js';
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
  const [aplicaciones, retenciones, ajustes] = await Promise.all([
    consultas.aplicacionesDe(id),
    consultas.retencionesDe(id),
    consultas.ajustesDe(id),
  ]);
  return {
    ...cobroDto(fila),
    aplicaciones: aplicaciones.map(lineaDeCobroDto),
    retenciones: retenciones.map(retencionDeCobroDto),
    ajustes: ajustes.map(ajusteDto),
    avisos,
  };
}
