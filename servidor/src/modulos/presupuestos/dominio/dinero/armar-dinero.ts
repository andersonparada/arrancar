/**
 * «Dinero por mes»: termina = empieza + entra − sale. Empieza con el dinero de hoy y suma, mes por mes, lo que ya se
 * debe o le deben, los impuestos y lo previsto que falta. Las siembras van aparte y sin sumar.
 */
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { desplazarMes } from '../meses.js';
import type { DatosDelDinero } from './entrada.js';
import { hechosDe } from './hechos.js';
import { impuestosDelDinero, type ImpuestoConMes } from './impuestos-del-dinero.js';
import { grupo, lineasDeLoPrevisto, loConocido, type Linea } from './lineas.js';
import { repasarPrevisto, type Pieza, type Repaso } from './previsto.js';
import { repartirPrevisto, type PrevistoEnDinero, type PrevistoRepartido } from './previsto-en-dinero.js';
import type { DineroPorMesDto, MesDeDineroDto, PendienteDeRespuestaDto, PrevistoPorPagarDto } from './salida.js';
import { loAparte } from './aparte.js';

function repasoDe(datos: DatosDelDinero): Repaso {
  const { rubros, renglones, seguimientos, parametros } = datos;
  const hechos = hechosDe(datos);
  return repasarPrevisto({ rubros, renglones, seguimientos, hechos, restoQueSeIgnora: parametros.restoQueSeIgnora });
}

export const piezasPendientes = (datos: DatosDelDinero): Pieza[] => repasoDe(datos).piezas;

const pendienteDto = ({ pieza, rubro, sentido, base, ivaCentavos }: PrevistoEnDinero): PendienteDeRespuestaDto => ({
  renglonId: pieza.renglonId,
  rubro: rubro.nombre,
  mes: pieza.mes,
  monto: deCentavos(base + ivaCentavos),
  sinIva: deCentavos(base),
  mesesParaPagar: pieza.mesesParaPagar,
  sentido,
  mide: rubro.mide,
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

/** Junta las piezas de un mismo renglón y mes (la original y lo movido a él): se marcan juntas. */
function previstoDe({ pagos }: PrevistoRepartido): PrevistoPorPagarDto[] {
  const grupos = new Map<string, PrevistoRepartido['pagos'][number]>();
  for (const pago of pagos) {
    const clave = `${pago.pieza.renglonId}|${pago.pieza.mes}`;
    const antes = grupos.get(clave);
    const base = pago.base + (antes?.base ?? 0);
    grupos.set(clave, { ...pago, base, ivaCentavos: pago.ivaCentavos + (antes?.ivaCentavos ?? 0) });
  }
  return [...grupos.values()].map((pago) => ({ ...pendienteDto(pago), mesDePago: pago.mesDePago }));
}

const respuestas = ({ porResponder, sinConfirmar }: PrevistoRepartido) => ({
  porResponder: porResponder.map(pendienteDto),
  sinConfirmar: sinConfirmar.map(pendienteDto),
});

export function armarDineroPorMes(datos: DatosDelDinero): DineroPorMesDto {
  const reparto = repartirPrevisto(repasoDe(datos), datos);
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
    previsto: previstoDe(reparto),
    conVentas: datos.conVentas,
    leDebenVencido: conocido.vencido,
    ...loAparte(datos, avisos),
  };
}
