import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type {
  ConsultasDeLaRevisionDeDirectos,
  FaltantesDeUnaPersona,
  RegistroTardio,
  SalidaAlDepositar,
  VentaSinCajaAnulada,
} from '../../puertos/puertos-de-la-revision-de-directos.js';

export const AVISO_DEL_CHEQUE_DEVUELTO =
  'El sistema no puede comprobar si el cheque que se devolvió a un cliente seguía guardado.';
export const AVISO_DEL_LIBRO_DE_VENTAS =
  'Aquí no entra lo anotado a mano en Libro de ventas como «valores por depositar»: revíselo aparte.';

export type PapelEnLoNoCobrado = 'vendio' | 'autorizo' | 'autoaprobo';

export interface NoSeCobroDto {
  persona: string | null;
  papel: PapelEnLoNoCobrado;
  /** Ventas, no pagos. */
  cantidad: number;
  total: string;
}

export interface RevisionDeDirectosDto {
  ventasAnuladas: Array<Omit<VentaSinCajaAnulada, 'ventaId' | 'montoCentavos'> & { monto: string }>;
  /** Cantidad y total de «No se cobró» por quien vendió y por quien autorizó, con las autoaprobadas aparte. */
  noSeCobro: NoSeCobroDto[];
  registradoDespuesDelCorte: Array<Omit<RegistroTardio, 'montoCentavos'> & { monto: string }>;
  faltantesPorPersona: Array<{ persona: string | null; cantidad: number; total: string }>;
  salidaAlDepositar: { salio: string; depositado: string; faltante: string; sobrante: string };
}

interface Grupo {
  persona: string | null;
  papel: PapelEnLoNoCobrado;
  ventas: Set<string>;
  centavos: number;
}

export function noSeCobroPorPersona(anuladas: readonly VentaSinCajaAnulada[]): NoSeCobroDto[] {
  const grupos = new Map<string, Grupo>();
  const sumar = (papel: PapelEnLoNoCobrado, persona: string | null, fila: VentaSinCajaAnulada) => {
    const clave = `${papel}|${persona}`;
    const grupo = grupos.get(clave) ?? { persona, papel, ventas: new Set<string>(), centavos: 0 };
    grupo.ventas.add(fila.ventaId);
    grupo.centavos += fila.montoCentavos;
    grupos.set(clave, grupo);
  };
  for (const fila of anuladas.filter(({ devueltoCon }) => devueltoCon === 'no_se_cobro')) {
    sumar('vendio', fila.vendio, fila);
    sumar(fila.autoaprobada ? 'autoaprobo' : 'autorizo', fila.autorizo ?? fila.anulo, fila);
  }
  return [...grupos.values()].map(({ persona, papel, ventas, centavos }) => ({
    ...{ persona, papel, cantidad: ventas.size },
    total: deCentavos(centavos),
  }));
}

const anuladasDto = (anuladas: readonly VentaSinCajaAnulada[]) =>
  anuladas.map(({ ventaId: _, montoCentavos, ...fila }) => ({ ...fila, monto: deCentavos(montoCentavos) }));

const tardiosDto = (tardios: readonly RegistroTardio[]) =>
  tardios.map(({ montoCentavos, ...fila }) => ({ ...fila, monto: deCentavos(montoCentavos) }));

const faltantesDto = (faltantes: readonly FaltantesDeUnaPersona[]) =>
  faltantes.map(({ persona, cantidad, centavos }) => ({ persona, cantidad, total: deCentavos(centavos) }));

const salidaDto = (salida: SalidaAlDepositar) => ({
  salio: deCentavos(salida.salioCentavos),
  depositado: deCentavos(salida.depositadoCentavos),
  faltante: deCentavos(salida.faltanteCentavos),
  sobrante: deCentavos(salida.sobranteCentavos),
});

export async function leerLaRevision(
  consultas: ConsultasDeLaRevisionDeDirectos,
  rango: { desde: string; hasta: string },
): Promise<RevisionDeDirectosDto> {
  const anuladas = await consultas.ventasAnuladas(rango);
  return {
    ventasAnuladas: anuladasDto(anuladas),
    noSeCobro: noSeCobroPorPersona(anuladas),
    registradoDespuesDelCorte: tardiosDto(await consultas.registradoDespuesDelCorte(rango.hasta)),
    faltantesPorPersona: faltantesDto(await consultas.faltantesPorPersona(rango.hasta)),
    salidaAlDepositar: salidaDto(await consultas.salidaAlDepositar(rango)),
  };
}

/** Lo que el reporte no puede comprobar o no suma; lo del Libro de ventas solo se dice si la cuenta lo tiene. */
export function avisosDeLaRevision({ ventasAnuladas }: RevisionDeDirectosDto, conLibroDeVentas: boolean): string[] {
  return [
    ...(ventasAnuladas.some((v) => v.devueltoCon === 'mismo_cheque') ? [AVISO_DEL_CHEQUE_DEVUELTO] : []),
    ...(conLibroDeVentas ? [AVISO_DEL_LIBRO_DE_VENTAS] : []),
  ];
}
