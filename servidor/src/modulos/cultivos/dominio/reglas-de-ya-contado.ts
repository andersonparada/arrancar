import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { YaContadoFueraDePlazo, YaContadoMayorQueElSaldo, YaContadoSinConfirmar } from './errores-de-ya-contado.js';
import { desplazarMes, diasDelMes } from './meses.js';

/** Qué hacer al marcar más de lo que se anotó en el saldo (`ya_contado_mayor_que_el_saldo`). */
export type ModoAlPasarDelSaldo = 'avisar' | 'bloquear';

export const AVISO_PASA_DEL_SALDO =
  'Ya marcó más de lo que anotó en «Ya gastado». Es normal si la siembra empezó a media cosecha. Si no, revise el monto.';

export const AVISO_SIN_PARTIDA =
  'La contabilidad no hará una partida automática por esta marca: avise a su contador que este gasto ya está contado.';

/** El mismo día `meses` después; si ese mes no lo tiene, su último día. */
function sumarMeses(fecha: string, meses: number): string {
  const mes = desplazarMes(fecha, meses);
  const dia = Math.min(Number(fecha.slice(8, 10)), diasDelMes(mes));
  return `${mes.slice(0, 8)}${String(dia).padStart(2, '0')}`;
}

/** Se ofrece «ya está contado» a lo emitido antes del inicio y a lo de los primeros `meses` desde él. */
export function dentroDelPlazo(fechaDelOrigen: string, plazo: { inicio: string; meses: number }): boolean {
  return fechaDelOrigen < plazo.inicio || fechaDelOrigen < sumarMeses(plazo.inicio, plazo.meses);
}

/** @throws YaContadoFueraDePlazo */
export function exigirDentroDelPlazo(fechaDelOrigen: string, plazo: { inicio: string; meses: number }): void {
  if (!dentroDelPlazo(fechaDelOrigen, plazo)) throw new YaContadoFueraDePlazo(plazo.meses);
}

export interface MarcaContraElSaldo {
  saldoCentavos: number;
  yaMarcadoCentavos: number;
  montoCentavos: number;
}

/**
 * @returns el aviso si lo marcado pasa del saldo y se confirmó; `null` si no pasa.
 * @throws YaContadoMayorQueElSaldo si la empresa lo bloquea; YaContadoSinConfirmar si falta confirmar.
 */
export function revisarContraElSaldo(
  marca: MarcaContraElSaldo,
  { modo, confirmado }: { modo: ModoAlPasarDelSaldo; confirmado: boolean },
): string | null {
  const marcado = marca.yaMarcadoCentavos + marca.montoCentavos;
  if (marcado <= marca.saldoCentavos) return null;
  if (modo === 'bloquear')
    throw new YaContadoMayorQueElSaldo({ saldo: deCentavos(marca.saldoCentavos), marcado: deCentavos(marcado) });
  if (!confirmado) throw new YaContadoSinConfirmar(AVISO_PASA_DEL_SALDO);
  return AVISO_PASA_DEL_SALDO;
}

/**
 * Cómo se ofrece en la bandeja: la compra de antes del inicio no se puede asignar, así que es su acción principal; la
 * de los primeros meses lleva un enlace, si hay algún saldo donde pudo quedar.
 */
export function ofertaDeYaContado(
  fechaDelOrigen: string,
  empresa: { inicio: string | null; meses: number; haySaldos: boolean },
): 'principal' | 'enlace' | null {
  const { inicio, meses, haySaldos } = empresa;
  if (inicio === null) return null;
  if (fechaDelOrigen < inicio) return 'principal';
  return haySaldos && dentroDelPlazo(fechaDelOrigen, { inicio, meses }) ? 'enlace' : null;
}
