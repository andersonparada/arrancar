import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { nombreEnElPapel } from '../../textos';
import { NOMBRES_DE_FORMA, NOMBRES_DE_MEDIO } from '../../textos-de-cobros';
import type { LineaDeCobro, ReciboDeCobro } from '../../servicios/tipos-de-cobros';

const suma = (lineas: LineaDeCobro[]): number =>
  lineas.reduce((total, { monto }) => total + (aCentavos(monto) ?? 0), 0);

/** «Ampara el pago de» una factura: el tipo, la serie y el número, y la autorización cuando la tiene. */
export function textoDeLoQueAmpara(linea: Pick<LineaDeCobro, 'tipo' | 'documento' | 'autorizacionFel'>): string {
  // Una venta de control se cita solo por su número: nunca como factura ni con serie (§25.6).
  const tipo = linea.tipo === 'comprobante_interno' ? 'No.' : nombreEnElPapel(linea.tipo);
  const base = `${tipo} ${linea.documento}`;
  return linea.autorizacionFel ? `${base} · autorización ${linea.autorizacionFel}` : base;
}

/** Lo que el recibo bajó de cada documento, por separado: solo lo primero es dinero recibido. */
export function seccionesDelRecibo(recibo: Pick<ReciboDeCobro, 'aplicaciones' | 'retenciones' | 'diferencias'>) {
  return [
    { titulo: 'Ampara el pago de', lineas: recibo.aplicaciones },
    { titulo: 'Retenciones que el cliente descontó (no es dinero recibido)', lineas: recibo.retenciones },
    { titulo: 'Diferencias que la empresa perdonó (no es dinero recibido)', lineas: recibo.diferencias },
  ].filter(({ lineas }) => lineas.length > 0);
}

/** Lo cobrado en dinero, lo retenido y lo que el recibo cubre en total (dinero más retenciones), como texto. */
export function totalesDelRecibo(recibo: Pick<ReciboDeCobro, 'aplicaciones' | 'retenciones'>) {
  const dinero = suma(recibo.aplicaciones);
  const retenido = suma(recibo.retenciones);
  return {
    dinero: centavosATexto(dinero),
    retenido: centavosATexto(retenido),
    cubierto: centavosATexto(dinero + retenido),
    conRetenciones: retenido > 0,
  };
}

/** Cómo se recibió el dinero: «Depósito en el banco · Cheque 4521 (Banrural)». */
export function formaDeRecibirElDinero(recibo: ReciboDeCobro): string {
  const partes: string[] = [NOMBRES_DE_FORMA[recibo.forma]];
  if (recibo.medio) {
    const referencia = recibo.referencia ? ` ${recibo.referencia}` : '';
    const banco = recibo.bancoDelCheque ? ` (${recibo.bancoDelCheque})` : '';
    partes.push(`${NOMBRES_DE_MEDIO[recibo.medio]}${referencia}${banco}`);
  }
  return partes.join(' · ');
}

/** Lo que dice el recibo de un anticipo, para que se vea qué se está cobrando por adelantado. */
export function textoDelAnticipo(anticipo: NonNullable<ReciboDeCobro['anticipo']>): string[] {
  const lineas = [anticipo.naturaleza === 'bien' ? 'Anticipo por un bien.' : 'Anticipo por un servicio.'];
  if (anticipo.referenciaDeContrato) lineas.push(`Contrato: ${anticipo.referenciaDeContrato}.`);
  if (anticipo.serie && anticipo.numero) {
    lineas.push(
      `Recibo de anticipo ${anticipo.serie}-${anticipo.numero}, autorización ${anticipo.autorizacionFel ?? ''}.`,
    );
  }
  return lineas;
}
