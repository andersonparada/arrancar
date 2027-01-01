import '../../../../core/contratos/libro-de-ventas.contratos.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { periodoParaElPdf } from '../../../../core/impresion/pdf/monto-del-pdf.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import type { EventoParaRegla, LineaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import { porQueSinRegla } from './ventas-de-control.js';
import { ingresosSinFactura } from './ventas-ingresos.js';
import { planSinRegla } from './ventas-sin-regla.js';

type Registrado = EventosDominio['libro-de-ventas.documento_registrado'];
type Ligadas = NonNullable<Registrado['regulariza']>['ventas'];

/** Los centavos que admite de redondeo la factura frente a sus ventas: los del libro más uno por venta (contador). */
const tolerancia = (lineas: number, ventas: number): number => Math.max(5, lineas) + ventas;

/** La línea del combo repite el total de sus componentes: se cuenta una sola vez. */
const sinLineaDeCombo = (venta: Ligadas[number]) => ({
  ...venta,
  lineas: venta.lineas.filter(({ tipo }) => tipo !== 'combo'),
});

const ivaPendiente = (ventas: Ligadas): number =>
  ventas
    .flatMap((venta) => ingresosSinFactura(sinLineaDeCombo(venta), 'haber'))
    .filter(({ rol }) => rol === 'iva_pendiente_de_documentar')
    .reduce((suma, { haber }) => suma + haber, 0);

/** El concepto de la línea de mayor monto: allí va el centavo del redondeo. */
function conceptoMayor({ lineas }: Registrado): string | undefined {
  return [...lineas].sort((a, b) => b.baseCentavos - a.baseCentavos)[0]?.conceptoDeIngresoId;
}

function lineasDeLaLiga(datos: Registrado, iva: number, pendiente: number): LineaPlanificada[] {
  const diferencia = iva - pendiente;
  const redondeo: LineaPlanificada = {
    rol: 'ingresos_por_ventas',
    llave: conceptoMayor(datos) ?? null,
    debe: Math.max(diferencia, 0),
    haber: Math.max(-diferencia, 0),
  };
  const lineas: LineaPlanificada[] = [
    { rol: 'iva_pendiente_de_documentar', debe: pendiente, haber: 0 },
    { rol: 'iva_debito_fiscal', debe: 0, haber: iva },
    redondeo,
  ];
  return lineas.filter(({ debe, haber }) => debe > 0 || haber > 0);
}

/** Por qué la diferencia no se puede asentar sola; `null` si es redondeo. */
function porQueNoSeAsienta(datos: Registrado, ventas: Ligadas, diferencia: number): string | null {
  const sinPartidaPropia = ventas.map(porQueSinRegla).find((porQue) => porQue !== null);
  if (sinPartidaPropia) return sinPartidaPropia;
  return Math.abs(diferencia) > tolerancia(datos.lineas.length, ventas.length)
    ? 'El IVA de la factura no coincide con el de las ventas que cubre.'
    : null;
}

function glosaDeLaLiga({ periodo, fechaEmision }: Registrado): string {
  const deOtroMes = periodo.slice(0, 7) !== fechaEmision.slice(0, 7);
  return glosaDe(deOtroMes ? `IVA de la entrega de ${periodoParaElPdf(periodo)}` : 'IVA de una venta ya anotada');
}

/**
 * La factura de ventas ya anotadas sin factura no es un ingreso nuevo: solo pasa su IVA pendiente a débito fiscal (Debe
 * IVA pendiente / Haber IVA débito; el redondeo, a las ventas). Anularla reversa por el mismo origen (VCJ-9).
 */
export function planDeLaFacturaLigada(evento: EventoParaRegla, datos: Registrado, modulo: string): PlanDeHecho {
  const { ventas, noAntesDe } = datos.regulariza!;
  // La que vuelve a ligar no queda antes de la reversa de la anterior: el IVA no se vería dos veces entre las dos.
  const fechaDelHecho = noAntesDe && noAntesDe > datos.fechaEmision ? noAntesDe : datos.fechaEmision;
  const iva = datos.lineas.reduce((suma, linea) => suma + linea.ivaCentavos, 0);
  const pendiente = ivaPendiente(ventas);
  if (iva === 0 && pendiente === 0) return { tipo: 'sin_partida', fechaDelHecho };
  const porQue = porQueNoSeAsienta(datos, ventas, iva - pendiente);
  if (porQue) {
    const montos = `IVA de la factura: Q${deCentavos(iva)}. IVA pendiente de las ventas: Q${deCentavos(pendiente)}.`;
    return planSinRegla(evento, { porQue: `${porQue} ${montos}`, queHacer: 'Lo resuelve su contador.' });
  }
  return {
    tipo: 'partida',
    partida: {
      fechaDelHecho,
      glosa: glosaDeLaLiga(datos),
      origen: { modulo, documentoId: datos.documentoId },
      lineas: lineasDeLaLiga(datos, iva, pendiente),
      soloSiCambiaDeCuenta: true,
    },
  };
}
