import { PARTES_QUE_SE_ANULAN } from '../dominio/anulacion-de-apertura.js';
import { avisoDeCorteQueNoEsFinDeMes } from '../../core/monedas/dominio/aviso-de-corte.js';
import { avisosDeLaPartida } from '../dominio/apertura.js';
import { aCentavos } from '../dominio/centavos.js';
import { calcularCuadre, calcularCuadreDeTarjeta, compararConLibros } from '../dominio/cuadre-de-apertura.js';
import { hallazgosDeCierre, type CuentaParaLaRevision } from '../dominio/hallazgos-de-cierre.js';
import { esSaldoPrincipal } from '../dominio/partes-de-apertura.js';
import type { AvisoDeApertura, PartidaDeAperturaDto, SaldoInicialResumenDto } from './dto/saldo-inicial.dto.js';
import type { CuentaConSuCabecera, PartidaDeLaBase } from './puertos/consultas-de-saldos-iniciales.js';

/** Lo que cambia el armado según la empresa: la fecha de corte, si la carga está cerrada y la antigüedad de los cheques. */
export interface ContextoDeLaFicha {
  corte: string | null;
  cerrada: boolean;
  mesesDeVencimiento: number;
  permiteSobregiro: boolean;
}

/** Corregir o eliminar una partida: con la carga abierta y sin que el banco ya la haya visto ni se haya anulado. */
function sePuedeCambiar(partida: PartidaDeLaBase, { corte, cerrada }: ContextoDeLaFicha): boolean {
  if (cerrada || corte === null || esSaldoPrincipal(partida.parte)) return false;
  return partida.conciliadaEn === null && !partida.anulada && !partida.revertida;
}

/** Se anula con un inverso (§5.3): una partida vigente de las que se anulan, que el banco todavía no ha visto en una conciliación. */
function sePuedeAnular(partida: PartidaDeLaBase, { corte }: ContextoDeLaFicha): boolean {
  if (corte === null || !(PARTES_QUE_SE_ANULAN as readonly string[]).includes(partida.parte)) return false;
  return partida.conciliadaEn === null && !partida.anulada && !partida.revertida;
}

const AVISO_EN_LA_FICHA = { cheque_antiguo: 'antiguo', deposito_viejo: 'deposito_viejo' } as const;

/** Las insignias de la ficha («Antiguo», «Revisar»): los mismos avisos que se dan al guardar. */
function avisosDeLaFicha(partida: PartidaDeLaBase, { corte, mesesDeVencimiento }: ContextoDeLaFicha) {
  if (corte === null) return [];
  return avisosDeLaPartida(partida, { corte, mesesDeVencimiento }).map(({ codigo }) => AVISO_EN_LA_FICHA[codigo]);
}

/** La partida como la ve la pantalla. */
export function partidaDeApertura(partida: PartidaDeLaBase, contexto: ContextoDeLaFicha): PartidaDeAperturaDto {
  const { conciliacionId: _conciliacionId, cuentaBancariaId: _cuentaBancariaId, ...datos } = partida;
  const esPosfechado = partida.parte === 'cheque_posfechado';
  const puedeCambiar = sePuedeCambiar(partida, contexto);
  return {
    ...datos,
    conceptoId: esPosfechado ? partida.conceptoId : null,
    conceptoNombre: esPosfechado ? partida.conceptoNombre : null,
    avisos: avisosDeLaFicha(partida, contexto),
    puedeCorregir: puedeCambiar,
    puedeEliminar: puedeCambiar,
    puedeAnular: sePuedeAnular(partida, contexto),
  };
}

const formaDe = (cuenta: CuentaConSuCabecera, partidas: PartidaDeLaBase[]) => {
  if (cuenta.cabeceraId === null) return 'sin_saldo' as const;
  return partidas.some((p) => p.parte === 'saldo_global' && !p.anulada)
    ? ('global' as const)
    : ('con_partidas' as const);
};

/** Una cuenta con partidas y sin saldo del banco cargado lo tiene en cero. */
const saldoDelBanco = (saldo: string | null, forma: ReturnType<typeof formaDe>) =>
  saldo ?? (forma === 'con_partidas' ? '0.00' : null);

const identidadDeLaCuenta = ({
  cuentaBancariaId,
  cuentaNombre,
  bancoNombre,
  activa,
  esTarjeta,
  moneda,
}: CuentaConSuCabecera) => ({
  cuentaBancariaId,
  cuentaNombre,
  bancoNombre,
  activa,
  esTarjeta,
  moneda,
});

/** El cuadre de una cuenta con las partidas que tiene (las de todas las partes, el posfechado incluido). */
export function resumenDeLaCuenta(
  cuenta: CuentaConSuCabecera,
  partidas: PartidaDeLaBase[],
  contexto: ContextoDeLaFicha,
): SaldoInicialResumenDto {
  const calcular = cuenta.esTarjeta ? calcularCuadreDeTarjeta : calcularCuadre;
  const cuadre = calcular(partidas);
  const enQuetzales = calcular(partidas.map((partida) => ({ ...partida, monto: partida.montoEnQuetzales })));
  const comparacion = compararConLibros(enQuetzales.saldoEnLibrosAlCorte, cuenta.saldoSegunLibrosAnteriores);
  const forma = formaDe(cuenta, partidas);
  return {
    ...identidadDeLaCuenta(cuenta),
    forma,
    fechaDeCorte: contexto.corte,
    ...cuadre,
    saldoEnLibrosAlCorteEnQuetzales: enQuetzales.saldoEnLibrosAlCorte,
    saldoSegunEstadoDeCuenta: saldoDelBanco(cuadre.saldoSegunEstadoDeCuenta, forma),
    saldoSegunLibrosAnteriores: cuenta.saldoSegunLibrosAnteriores,
    ...comparacion,
    tieneEvidencia: cuenta.tieneEvidencia,
    tieneConciliaciones: cuenta.tieneConciliaciones,
    puedeEditar: !contexto.cerrada && contexto.corte !== null,
    puedeEliminar: cuenta.cabeceraId !== null && !contexto.cerrada && !cuenta.tieneConciliaciones,
  };
}

/** Los hallazgos de §5.6 a partir de los resúmenes de las cuentas. */
export function hallazgosDeLosResumenes(resumenes: SaldoInicialResumenDto[], permiteSobregiro: boolean) {
  const cuentas: CuentaParaLaRevision[] = resumenes.map((resumen) => ({ ...resumen }));
  return hallazgosDeCierre(cuentas, permiteSobregiro);
}

/** Avisos de la cuenta al guardar (no bloquean): saldo negativo sin permiso de sobregiro y diferencia con los libros. */
export function avisosDeLaCuenta(
  resumen: SaldoInicialResumenDto,
  politicas: { permiteSobregiro: boolean; avisaElCorte: boolean },
): AvisoDeApertura[] {
  const { permiteSobregiro, avisaElCorte } = politicas;
  const avisos: AvisoDeApertura[] = [];
  if (
    !resumen.esTarjeta &&
    resumen.forma !== 'sin_saldo' &&
    aCentavos(resumen.saldoEnLibrosAlCorte) < 0 &&
    !permiteSobregiro
  ) {
    avisos.push({
      codigo: 'saldo_negativo_sin_sobregiro',
      mensaje: 'El saldo en libros al corte es negativo y la empresa no permite sobregiro: revise las partidas.',
    });
  }
  if (resumen.saldoSegunLibrosAnteriores !== null && !resumen.cuadra) {
    avisos.push({
      codigo: 'no_cuadra',
      mensaje: `El saldo en libros al corte${enQuetzalesSiEsExtranjera(resumen.moneda)} difiere del saldo de los libros anteriores en ${resumen.diferencia}.`,
    });
  }
  return [...avisos, ...(avisaElCorte ? avisoDelCorte(resumen) : [])];
}

/** U-9: una cuenta en moneda extranjera con corte a mitad de mes avisa que el diferencial anterior lo registra el contador. */
function avisoDelCorte(resumen: SaldoInicialResumenDto): AvisoDeApertura[] {
  const mensaje = resumen.fechaDeCorte
    ? avisoDeCorteQueNoEsFinDeMes({ moneda: resumen.moneda, corte: resumen.fechaDeCorte })
    : null;
  return mensaje ? [{ codigo: 'corte_no_es_fin_de_mes', mensaje }] : [];
}

/** En una cuenta extranjera el cuadre compara el equivalente en quetzales al tipo del corte, y el aviso lo dice. */
const enQuetzalesSiEsExtranjera = (moneda: string) =>
  moneda === 'GTQ' ? '' : ` (su equivalente en quetzales al tipo del corte)`;
