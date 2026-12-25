import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { AjusteDeConteo } from '../../dominio/conteos/ajuste-de-conteo.js';
import { diferenciaDe, type ConteoDeValores } from '../../dominio/conteos/conteo.js';
import type { FilaDeAjusteDeConteo, FilaDeConteo } from '../puertos/puertos-de-conteos.js';

/** Lo que responde guardar un conteo: igual cuadre o no. */
export interface ConteoCiegoDto {
  id: string;
  fecha: string;
  contadoEn: string;
}

export interface AjusteDeConteoDto extends Omit<AjusteDeConteo, 'montoCentavos'> {
  monto: string;
  registradoPor: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  /** Lo registró quien contó: no hubo otra persona que lo revisara. */
  hechoPorUnaSolaPersona: boolean;
}

export interface ConteoDeValoresDto extends ConteoCiegoDto {
  /** Nulo para quien no ve las cifras y no registró ese conteo. */
  efectivoContado: string | null;
  contadoPor: string | null;
  registradoPor: string | null;
  /** Solo para quien puede ver las cifras, igual que la diferencia y los ajustes. */
  efectivoEsperado?: string;
  diferencia?: string;
  ajustes?: AjusteDeConteoDto[];
}

export const conteoCiegoDto = ({ id, fecha, contadoEn }: ConteoDeValores): ConteoCiegoDto => ({ id, fecha, contadoEn });

/** El ajuste sin lo que se lee de otras tablas; es lo que guarda la auditoría. */
export function datosDeAjusteDeConteoDto({ montoCentavos, ...ajuste }: AjusteDeConteo) {
  return { ...ajuste, monto: deCentavos(montoCentavos) };
}

export function ajusteDeConteoDto(fila: FilaDeAjusteDeConteo, conteo: ConteoDeValores): AjusteDeConteoDto {
  const { ajuste, registradoPor, registradoPorId, anulacion } = fila;
  return {
    ...datosDeAjusteDeConteoDto(ajuste),
    registradoPor,
    fechaDeAnulacion: anulacion?.fecha ?? null,
    motivoDeAnulacion: anulacion?.motivo ?? null,
    hechoPorUnaSolaPersona: registradoPorId === conteo.registradoPorId,
  };
}

const conteoLeidoDto = ({ conteo, registradoPor }: FilaDeConteo) => {
  const { contadoCentavos, contadoPor } = conteo;
  return { ...conteoCiegoDto(conteo), efectivoContado: deCentavos(contadoCentavos), contadoPor, registradoPor };
};

/** Lo que ve quien solo cuenta: lo contado en sus conteos y nada de los ajenos, o el conteo dejaría de ser a ciegas. */
export function conteoSinCifrasDto(fila: FilaDeConteo, usuarioId: string): ConteoDeValoresDto {
  const leido = conteoLeidoDto(fila);
  return fila.conteo.registradoPorId === usuarioId ? leido : { ...leido, efectivoContado: null };
}

export function conteoConCifrasDto(fila: FilaDeConteo, ajustes: FilaDeAjusteDeConteo[]): ConteoDeValoresDto {
  const { conteo } = fila;
  return {
    ...conteoLeidoDto(fila),
    efectivoEsperado: deCentavos(conteo.esperadoCentavos),
    diferencia: deCentavos(diferenciaDe(conteo)),
    ajustes: ajustes
      .filter(({ ajuste }) => ajuste.conteoId === conteo.id)
      .map((ajuste) => ajusteDeConteoDto(ajuste, conteo)),
  };
}
