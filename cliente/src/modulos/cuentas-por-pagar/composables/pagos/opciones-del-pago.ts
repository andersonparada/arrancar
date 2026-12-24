import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { formatearMonto, formatearNit } from '@/modulos/core/utilidades/formato';
import type {
  CargoParaPagar,
  CuentaParaPagar,
  FormaDePagoNuevo,
  MediosDePago,
  ProveedorPorPagar,
} from '../../servicios/tipos-de-pagos';
import { textoDeCentavos } from '../dinero';
import { esFormaDeApertura, sirveParaLaForma } from './edicion-de-pago';
import { cuentaSirveParaLaDeuda } from './moneda-del-pago';

export const ETIQUETAS_DE_FORMA: Record<FormaDePagoNuevo, string> = {
  cheque: 'Cheque',
  nota_de_debito: 'Transferencia o débito',
  tarjeta: 'Tarjeta de crédito',
  nota_ligada: 'Nota ya registrada',
  cuenta_de_apertura: 'Cuenta de apertura',
  cheque_de_apertura: 'Cheque de apertura',
};

/** El permiso que el servidor pide en la ruta de cada forma. */
export const PERMISO_DE_FORMA: Record<FormaDePagoNuevo, string> = {
  cheque: 'cuentas-por-pagar.pagos.emitir',
  nota_de_debito: 'cuentas-por-pagar.pagos.emitir',
  tarjeta: 'cuentas-por-pagar.pagos.pagar-con-tarjeta',
  nota_ligada: 'cuentas-por-pagar.pagos.ligar-notas-de-debito',
  cuenta_de_apertura: 'cuentas-por-pagar.pagos.aplicar-a-apertura',
  cheque_de_apertura: 'cuentas-por-pagar.pagos.ligar-cheques-de-apertura',
};

const ORDEN_DE_FORMAS: FormaDePagoNuevo[] = [
  'cheque',
  'nota_de_debito',
  'tarjeta',
  'nota_ligada',
  'cheque_de_apertura',
  'cuenta_de_apertura',
];

/**
 * Las pestañas que el usuario puede usar: por permiso y, las dos de apertura, solo si el proveedor elegido tiene saldos
 * iniciales por pagar (y la de cheque de apertura, solo en quetzales: PU-13). Con `cargos` en `null` (todavía sin proveedor) solo cuenta el permiso.
 */
export function formasDisponibles(
  puede: (permiso: string) => boolean,
  cargos: readonly CargoParaPagar[] | null,
): FormaDePagoNuevo[] {
  const hayCargosPara = (forma: FormaDePagoNuevo): boolean =>
    cargos === null || !esFormaDeApertura(forma) || cargos.some((cargo) => sirveParaLaForma(cargo, forma));
  return ORDEN_DE_FORMAS.filter((forma) => puede(PERMISO_DE_FORMA[forma]) && hayCargosPara(forma));
}

const porTexto = (a: { texto: string }, b: { texto: string }): number =>
  a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' });

/** Lo que se debe: los quetzales con su disponible y, aparte, las monedas extranjeras (nunca sumadas). */
function textoDeLoQueSeDebe(porPagar: string, disponible: string, monedas: readonly string[]): string {
  const extranjeras = monedas.filter((moneda) => moneda !== 'GTQ');
  const enQuetzales = monedas.length === 0 || monedas.includes('GTQ');
  const partes = [
    ...(enQuetzales
      ? [
          `por pagar ${formatearMonto(porPagar)}${porPagar === disponible ? '' : ` (disponible ${formatearMonto(disponible)})`}`,
        ]
      : []),
    ...(extranjeras.length > 0 ? [`también en ${extranjeras.join(', ')}`] : []),
  ];
  return partes.join(' · ');
}

/** Los proveedores con algo por pagar, por nombre (con su NIT y lo que se les debe, para no confundir homónimos). */
export function opcionesDeProveedores(proveedores: readonly ProveedorPorPagar[]): OpcionBuscable<string>[] {
  return proveedores
    .map(({ proveedorId, nombre, nit, porPagar, disponible, monedas }) => ({
      valor: proveedorId,
      texto: `${nombre}${nit ? ` · NIT ${formatearNit(nit)}` : ''} · ${textoDeLoQueSeDebe(porPagar, disponible, monedas)}`,
    }))
    .sort(porTexto);
}

/** Agrega el proveedor elegido si la lista no lo trae (se compara por id: el mismo proveedor puede llegar como otro objeto). */
export function conProveedorElegido(
  lista: readonly ProveedorPorPagar[],
  elegido: ProveedorPorPagar | undefined,
): readonly ProveedorPorPagar[] {
  return elegido && !lista.some((p) => p.proveedorId === elegido.proveedorId) ? [...lista, elegido] : lista;
}

const esTarjeta = (cuenta: CuentaParaPagar): boolean => cuenta.tipo === 'tarjeta_de_credito';

/**
 * Las cuentas que no son tarjeta (la nota de débito y el cheque nunca van contra una tarjeta: el servidor lo rechaza) y
 * que sirven para la deuda: de su moneda o, si una de las dos es el quetzal, cruzando el tipo acordado.
 */
const cuentasDeSiempre = (medios: MediosDePago | null, deuda: string | null): CuentaParaPagar[] =>
  (medios?.cuentas ?? []).filter((cuenta) => !esTarjeta(cuenta) && cuentaSirveParaLaDeuda(deuda, cuenta.moneda));

/** Cada chequera activa con su siguiente cheque; sin cheques disponibles se ve apagada. */
export function opcionesDeChequeras(
  medios: MediosDePago | null,
  deuda: string | null = null,
): OpcionBuscable<string>[] {
  const opciones = cuentasDeSiempre(medios, deuda).flatMap((cuenta) =>
    cuenta.chequeras.map((chequera) => {
      const siguiente =
        chequera.siguienteNumero === null ? 'sin cheques disponibles' : `siguiente cheque ${chequera.siguienteNumero}`;
      const serie = chequera.serie ? `serie ${chequera.serie}` : 'sin serie';
      return {
        valor: chequera.chequeraId,
        texto: `${cuenta.nombre} · chequera ${serie} · ${siguiente} · saldo ${formatearMonto(textoDeCentavos(cuenta.saldoCentavos), cuenta.moneda)}`,
        deshabilitada: chequera.siguienteNumero === null,
      };
    }),
  );
  return opciones.sort(porTexto);
}

/** Las cuentas activas con su saldo a la fecha. */
export function opcionesDeCuentas(medios: MediosDePago | null, deuda: string | null = null): OpcionBuscable<string>[] {
  return cuentasDeSiempre(medios, deuda)
    .map((cuenta) => ({
      valor: cuenta.cuentaBancariaId,
      texto: `${cuenta.nombre} · saldo ${formatearMonto(textoDeCentavos(cuenta.saldoCentavos), cuenta.moneda)}`,
    }))
    .sort(porTexto);
}

/** Las tarjetas de crédito activas, con el saldo por pagar (y el disponible si tienen límite, solo para orientar). */
export function opcionesDeTarjetas(medios: MediosDePago | null): OpcionBuscable<string>[] {
  return (medios?.cuentas ?? [])
    .filter(esTarjeta)
    .map((tarjeta) => ({ valor: tarjeta.cuentaBancariaId, texto: `${tarjeta.nombre}${detalleDeTarjeta(tarjeta)}` }))
    .sort(porTexto);
}

function detalleDeTarjeta({ saldoPorPagarCentavos, limiteDeCreditoCentavos }: CuentaParaPagar): string {
  if (saldoPorPagarCentavos === undefined || saldoPorPagarCentavos === null) return '';
  const saldo = ` · por pagar ${formatearMonto(textoDeCentavos(saldoPorPagarCentavos))}`;
  if (limiteDeCreditoCentavos === undefined || limiteDeCreditoCentavos === null) return saldo;
  const libre = Math.max(0, limiteDeCreditoCentavos - saldoPorPagarCentavos);
  return `${saldo} · disponible ${formatearMonto(textoDeCentavos(libre))}`;
}

/** Una cuenta de Bancos vista en alguna nota ya registrada. */
export interface CuentaDeNota {
  cuentaBancariaId: string;
  cuentaBancariaNombre: string;
}

/** Suma a las cuentas ya vistas las de las notas nuevas, sin repetir; sin cambios devuelve la misma lista. */
export function juntarCuentasDeNotas(
  vistas: readonly CuentaDeNota[],
  notas: readonly CuentaDeNota[],
): readonly CuentaDeNota[] {
  const conocidas = new Set(vistas.map(({ cuentaBancariaId }) => cuentaBancariaId));
  const nuevas = notas.filter(({ cuentaBancariaId }) => !conocidas.has(cuentaBancariaId));
  const unicas = [...new Map(nuevas.map((cuenta) => [cuenta.cuentaBancariaId, cuenta])).values()];
  return unicas.length === 0 ? vistas : [...vistas, ...unicas];
}

/**
 * Las cuentas por las que filtrar las notas: las de Bancos y, si el usuario no puede verlas (solo liga notas), las
 * cuentas que se han visto en las notas, acumuladas para que el selector no se encoja al filtrar.
 */
export function opcionesDeCuentasParaNotas(
  medios: MediosDePago | null,
  vistas: readonly CuentaDeNota[],
): OpcionBuscable<string>[] {
  const deBancos = cuentasDeSiempre(medios, null).map((cuenta) => ({
    valor: cuenta.cuentaBancariaId,
    texto: cuenta.nombre,
  }));
  const deNotas = vistas.map((cuenta) => ({ valor: cuenta.cuentaBancariaId, texto: cuenta.cuentaBancariaNombre }));
  const unicas = new Map((deBancos.length > 0 ? deBancos : deNotas).map((opcion) => [opcion.valor, opcion]));
  return [...unicas.values()].sort(porTexto);
}
