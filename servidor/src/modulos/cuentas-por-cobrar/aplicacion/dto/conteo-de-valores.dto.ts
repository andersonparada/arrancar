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
  efectivoContado: string;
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

/** Lo que ve cualquiera que ve los conteos: nada que diga cuánto se esperaba. */
export function conteoSinCifrasDto({ conteo, registradoPor }: FilaDeConteo): ConteoDeValoresDto {
  const { contadoCentavos, contadoPor } = conteo;
  return { ...conteoCiegoDto(conteo), efectivoContado: deCentavos(contadoCentavos), contadoPor, registradoPor };
}

export function conteoConCifrasDto(fila: FilaDeConteo, ajustes: FilaDeAjusteDeConteo[]): ConteoDeValoresDto {
  const { conteo } = fila;
  return {
    ...conteoSinCifrasDto(fila),
    efectivoEsperado: deCentavos(conteo.esperadoCentavos),
    diferencia: deCentavos(diferenciaDe(conteo)),
    ajustes: ajustes
      .filter(({ ajuste }) => ajuste.conteoId === conteo.id)
      .map((ajuste) => ajusteDeConteoDto(ajuste, conteo)),
  };
}
