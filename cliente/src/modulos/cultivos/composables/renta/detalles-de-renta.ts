import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { ContratoParaRenta } from '../../servicios/contratos-en-especie.api';
import { numeroDeContrato } from './edicion-de-renta';
import { nombreDelMes, type RentaDevengada } from './meses-de-renta';

const PERIODICIDADES: Record<string, string> = {
  mensual: 'cada mes',
  bimestral: 'cada dos meses',
  trimestral: 'cada tres meses',
  semestral: 'cada seis meses',
  anual: 'cada año',
  por_cosecha: 'en cada cosecha',
  unica: 'una sola vez',
};

/** El título de la tarjeta: el número del contrato y con quién es. */
export const tituloDeContrato = (contrato: ContratoParaRenta): string =>
  `Contrato ${numeroDeContrato(contrato)} · ${contrato.contraparte}`;

/** Lo pactado, dicho con palabras: «10 quintal cada mes» o «25 % de la cosecha». */
export function rentaPactada(contrato: ContratoParaRenta): string {
  const cuando = PERIODICIDADES[contrato.periodicidad ?? ''];
  if (contrato.formaDeRenta === 'especie_porcentaje')
    return `${contrato.porcentajeDeCosecha ?? '—'} % de la cosecha${contrato.producto ? ` de ${contrato.producto}` : ''}`;
  const cantidad = [
    contrato.cantidadPorPeriodo ?? '—',
    contrato.unidadDeEspecie,
    contrato.producto && `de ${contrato.producto}`,
  ];
  return [cantidad.filter(Boolean).join(' '), cuando].filter(Boolean).join(' ');
}

/** El último mes con renta vigente de este contrato; `null` si no hay. */
export function ultimoMesDevengado(contratoId: string, rentas: readonly RentaDevengada[]): string | null {
  const meses = rentas
    .filter((r) => r.contratoId === contratoId && r.estado === 'vigente' && r.mes)
    .map((r) => r.mes as string)
    .sort();
  return meses.at(-1) ?? null;
}

/** Lo que muestra la tarjeta de un contrato en especie. */
export function resumenDeContrato(contrato: ContratoParaRenta, rentas: readonly RentaDevengada[]): DetalleDeRegistro[] {
  const ultimo = ultimoMesDevengado(contrato.id, rentas);
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Localidad', valor: contrato.localidadNombre },
    { etiqueta: 'Renta pactada', valor: rentaPactada(contrato) },
    { etiqueta: 'Desde', valor: formatearFecha(contrato.fechaDeInicio) },
    { etiqueta: 'Último mes devengado', valor: ultimo ? nombreDelMes(ultimo) : 'Ninguno todavía' },
  ];
  if (contrato.parcelas.length)
    detalles.push({
      etiqueta: 'Parcelas',
      valor: contrato.parcelas.map((p) => `${p.codigo} · ${p.nombre}`).join(', '),
      largo: true,
    });
  return detalles;
}
