import { MotivoDeRebajaObligatorio, PrecioPosteriorMenor, RebajaHaciaAtras } from './errores-de-labor.js';
import type { PrecioVigente } from './reglas-de-precio.js';
import { FINCA_SIN_ASIGNAR, fechaLegible, type RelatoDePrecios } from './relato-de-precios.js';

/** Un precio y el que se le compara, que es mayor. */
export interface Rebaja {
  precio: PrecioVigente;
  referencia: PrecioVigente;
}

export function faltaElMotivo(relato: RelatoDePrecios, { precio, referencia }: Rebaja): MotivoDeRebajaObligatorio {
  const antes = relato.monto(referencia);
  const cuanto =
    antes === null
      ? `respecto del ${relato.fuente(referencia)}`
      : `de ${antes} (${relato.fuente(referencia)}) a ${relato.monto(precio)}`;
  return new MotivoDeRebajaObligatorio(
    `${relato.sujeto(precio.localidadId)} baja ${cuanto} desde el ${fechaLegible(precio.vigenteDesde)}: escriba el motivo de la rebaja (de 10 a 300 letras).`,
    { anterior: relato.detalle(referencia) },
  );
}

export function rebajaHaciaAtras(relato: RelatoDePrecios, { precio, referencia }: Rebaja): RebajaHaciaAtras {
  const antes = relato.monto(referencia);
  const tiene = antes === null ? `el ${relato.fuente(referencia)}` : `${antes} (${relato.fuente(referencia)})`;
  return new RebajaHaciaAtras(
    `${relato.sujeto(precio.localidadId)} ya tiene ${tiene}: solo se baja desde hoy en adelante.`,
    { anterior: relato.detalle(referencia) },
  );
}

/** El siguiente del mismo destino es menor y no tiene motivo: el que se pone lo volvería una rebaja sin constancia. */
export function siguienteMenor(relato: RelatoDePrecios, siguiente: PrecioVigente): PrecioPosteriorMenor {
  const monto = relato.monto(siguiente);
  const cual = `un precio ${monto === null ? '' : `de ${monto} `}desde el ${fechaLegible(siguiente.vigenteDesde)}`;
  return new PrecioPosteriorMenor(
    `${relato.sujeto(siguiente.localidadId)} tiene ${cual}, menor que este y sin motivo de rebaja: anúlelo primero, ponga este y vuelva a ponerlo con su motivo.`,
    { desde: siguiente.vigenteDesde, fincas: [relato.detalle(siguiente)] },
  );
}

/** Lo que le pasaría a una finca con el general que se quiere poner, y cómo salir. */
function salidaDelGeneral(relato: RelatoDePrecios, { precio, referencia }: Rebaja): string {
  const finca = relato.quien(precio.localidadId);
  const [antes, despues] = [relato.monto(referencia), relato.monto(precio)];
  const cuanto = antes === null ? '' : `de ${antes} a ${despues} `;
  const elSuyo = despues === null ? `el suyo del ${fechaLegible(precio.vigenteDesde)}` : `el de ${despues}`;
  return [
    `Con este precio general, ${finca} bajaría ${cuanto}el ${fechaLegible(precio.vigenteDesde)}, y ese precio no tiene motivo.`,
    `Si ${finca} no va a cobrar ${antes ?? 'el precio general'}, póngale antes su precio propio desde el ${fechaLegible(referencia.vigenteDesde)}.`,
    `Si sí lo va a cobrar, anule ${elSuyo}, ponga el general y vuelva a poner el de ${finca} con su motivo.`,
  ].join(' ');
}

/** Junta lo de cada finca a la vista y, de las que no se ven, solo dice a quién pedirlo. */
function porCadaFinca(
  relato: RelatoDePrecios,
  rebajas: readonly Rebaja[],
  textos: { visible: (rebaja: Rebaja) => string; oculta: string },
): PrecioPosteriorMenor {
  const frases = rebajas.map((rebaja) =>
    relato.ve(rebaja.precio.localidadId) ? textos.visible(rebaja) : textos.oculta,
  );
  return new PrecioPosteriorMenor([...new Set(frases)].join(' '), {
    desde: rebajas[0]?.precio.vigenteDesde,
    fincas: rebajas.map((rebaja) => relato.detalle(rebaja.precio)),
  });
}

export function generalQueDejaRebajas(relato: RelatoDePrecios, rebajas: readonly Rebaja[]): PrecioPosteriorMenor {
  return porCadaFinca(relato, rebajas, {
    visible: (rebaja) => salidaDelGeneral(relato, rebaja),
    oculta: `Con este precio general, ${FINCA_SIN_ASIGNAR} bajaría, y el precio que ya tiene cargado no lleva motivo. Pida el cambio a quien la tenga.`,
  });
}

function salidaDeLaAnulacion(relato: RelatoDePrecios, { precio, referencia }: Rebaja): string {
  const [antes, despues] = [relato.monto(referencia), relato.monto(precio)];
  const cuanto =
    antes === null || despues === null
      ? `respecto del ${relato.fuente(referencia)}`
      : `de ${antes} (${relato.fuente(referencia)}) a ${despues}`;
  const elSuyo = despues === null ? `el del ${fechaLegible(precio.vigenteDesde)}` : `el de ${despues}`;
  return `Si anula este precio, ${relato.quien(precio.localidadId)} bajaría ${cuanto} el ${fechaLegible(precio.vigenteDesde)}, y ese precio no tiene motivo. Anule primero ${elSuyo} y, después de anular este, vuelva a ponerlo con su motivo.`;
}

export function anulacionQueDejaRebajas(relato: RelatoDePrecios, rebajas: readonly Rebaja[]): PrecioPosteriorMenor {
  return porCadaFinca(relato, rebajas, {
    visible: (rebaja) => salidaDeLaAnulacion(relato, rebaja),
    oculta: `Si anula este precio, ${FINCA_SIN_ASIGNAR} bajaría sin motivo. Pida el cambio a quien la tenga.`,
  });
}
