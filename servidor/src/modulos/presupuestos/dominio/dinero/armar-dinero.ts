/**
 * «Dinero por mes»: termina = empieza + entra − sale. Empieza con el dinero de hoy y suma, mes por mes, lo que ya se
 * debe o le deben, los impuestos y lo previsto que falta. Las siembras van aparte y sin sumar.
 */
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { HechoDeDinero } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import { desplazarMes } from '../meses.js';
import type { DatosDelDinero } from './entrada.js';
import { impuestosDelDinero, type ImpuestoConMes } from './impuestos-del-dinero.js';
import { grupo, lineasDeLoPrevisto, loConocido, type Linea } from './lineas.js';
import { loQueFalta, type HechoQueConsume, type Pieza } from './previsto.js';
import { repartirPrevisto, type PrevistoEnDinero, type PrevistoRepartido } from './previsto-en-dinero.js';
import type { DineroPorMesDto, MesDeDineroDto, PendienteDeRespuestaDto } from './salida.js';
import { loAparte } from './aparte.js';

/** Una venta consume ingresos; una planilla, lo devengado y aparte su cuota patronal. */
function deUnHecho({ clase, mes, consumeCentavos, patronalCentavos = 0 }: HechoDeDinero): HechoQueConsume[] {
  if (clase === 'venta') return [{ mes, centavos: consumeCentavos, medidas: ['ingreso'] }];
  const devengado: HechoQueConsume = { mes, centavos: consumeCentavos, medidas: ['planilla'] };
  return [devengado, { ...devengado, centavos: patronalCentavos, soloDelMes: true }];
}

/** Las ventas y las planillas que ya ocurrieron, junto con las compras: lo que consume lo previsto. */
function hechosDe({ compras, aportes }: DatosDelDinero): HechoQueConsume[] {
  return [...compras, ...aportes.flatMap((a) => a.hechos ?? []).flatMap(deUnHecho)];
}

export function piezasPendientes(datos: DatosDelDinero): Pieza[] {
  const { rubros, renglones, seguimientos, parametros } = datos;
  const hechos = hechosDe(datos);
  return loQueFalta({ rubros, renglones, seguimientos, hechos, restoQueSeIgnora: parametros.restoQueSeIgnora });
}

const pendienteDto = ({ pieza, rubro, base, ivaCentavos }: PrevistoEnDinero): PendienteDeRespuestaDto => ({
  renglonId: pieza.renglonId,
  rubro: rubro.nombre,
  mes: pieza.mes,
  monto: deCentavos(base + ivaCentavos),
  sinIva: deCentavos(base),
});

interface Partes {
  lineas: readonly Linea[];
  impuestos: readonly ImpuestoConMes[];
}

function armarMes(mes: string, empieza: number, partes: Partes) {
  const lineas = partes.lineas.filter((linea) => linea.mes === mes);
  const impuestos = partes.impuestos.filter((impuesto) => impuesto.mes === mes);
  const suma = (sentido: Linea['sentido']) =>
    lineas.filter((l) => l.sentido === sentido).reduce((total, l) => total + l.centavos, 0);
  const entra = suma('entra');
  const sale = suma('sale') + impuestos.reduce((total, i) => total + i.centavos, 0);
  const termina = empieza + entra - sale;
  const dto: MesDeDineroDto = {
    mes,
    empieza: deCentavos(empieza),
    entra: deCentavos(entra),
    sale: deCentavos(sale),
    termina: deCentavos(termina),
    lineas: agrupadas(lineas),
    impuestos: impuestos.map(({ dto: impuesto }) => impuesto),
  };
  return { dto, termina };
}

/** Una línea por origen, concepto y sentido. */
function agrupadas(lineas: readonly Linea[]): MesDeDineroDto['lineas'] {
  const grupos = new Map<string, Linea>();
  for (const linea of lineas) {
    const clave = `${linea.origen}|${linea.concepto ?? ''}|${linea.sentido}`;
    const antes = grupos.get(clave)?.centavos ?? 0;
    grupos.set(clave, { ...linea, centavos: antes + linea.centavos });
  }
  return [...grupos.values()].map(({ origen, concepto, sentido, centavos }) => ({
    origen,
    concepto,
    sentido,
    monto: deCentavos(centavos),
  }));
}

function lineaDeTiempo(datos: DatosDelDinero, empieza: number, partes: Partes) {
  const mesActual = `${datos.hoy.slice(0, 7)}-01`;
  const meses: MesDeDineroDto[] = [];
  let primero: DineroPorMesDto['primerMesEnQueFalta'] = null;
  let saldo = empieza;
  for (let i = 0; i < datos.meses; i += 1) {
    const { dto, termina } = armarMes(desplazarMes(mesActual, i), saldo, partes);
    meses.push(dto);
    saldo = termina;
    if (!primero && termina < 0) primero = { mes: dto.mes, falta: deCentavos(-termina) };
  }
  return { meses, primerMesEnQueFalta: primero };
}

/** El dinero de hoy, por origen. */
function saldosDe({ aportes, permisos }: DatosDelDinero) {
  const conSaldo = aportes.filter((a) => a.saldos && a.saldos.length > 0);
  return {
    empieza: conSaldo.flatMap((a) => a.saldos!).reduce((total, s) => total + s.centavos, 0),
    saldos: conSaldo.map((a) =>
      grupo(
        a.titulo,
        permisos.has(a.permisoDeDetalle),
        a.saldos!.map((s) => [s.nombre, s.centavos] as [string, number]),
      ),
    ),
  };
}

const respuestas = ({ porResponder, sinConfirmar }: PrevistoRepartido) => ({
  porResponder: porResponder.map(pendienteDto),
  sinConfirmar: sinConfirmar.map(pendienteDto),
});

export function armarDineroPorMes(datos: DatosDelDinero): DineroPorMesDto {
  const reparto = repartirPrevisto(piezasPendientes(datos), datos);
  const conocido = loConocido(datos);
  const { impuestos, avisos } = impuestosDelDinero(reparto, datos);
  const { empieza, saldos } = saldosDe(datos);
  const lineas = [...conocido.lineas, ...lineasDeLoPrevisto(reparto)];
  return {
    hoy: datos.hoy,
    empieza: deCentavos(empieza),
    saldos,
    ...lineaDeTiempo(datos, empieza, { lineas, impuestos }),
    ...respuestas(reparto),
    leDebenVencido: conocido.vencido,
    ...loAparte(datos, avisos),
  };
}
