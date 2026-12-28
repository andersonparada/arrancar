import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Planilla } from '../../servicios/planillas.api';
import { numeroDePlanilla } from './edicion-de-planilla';

const NOMBRES_DE_TIPO: Record<Planilla['tipo'], string> = {
  ordinaria: 'Ordinaria',
  complementaria: 'Complementaria',
  aguinaldo: 'Aguinaldo',
  bono_14: 'Bono 14',
  finiquito: 'Finiquito',
  vacaciones: 'Vacaciones',
};

/** Un finiquito liquida y una de vacaciones paga goces: ninguna lleva capturas ni reparto de días trabajados. */
export const pagaDiasTrabajados = (tipo: Planilla['tipo']): boolean => tipo !== 'finiquito' && tipo !== 'vacaciones';

export const nombreDelTipoDePlanilla = (tipo: Planilla['tipo']): string => NOMBRES_DE_TIPO[tipo];

const periodo = (planilla: Planilla): string =>
  `${formatearFecha(planilla.desde)} al ${formatearFecha(planilla.hasta)}`;

/** Lo que dice cada tarjeta de la lista: grupo, período, fecha de pago y, con permiso, el neto. */
export function detallesDeLaTarjeta(planilla: Planilla, nombreDelGrupo: string): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Grupo de pago', valor: nombreDelGrupo },
    { etiqueta: 'Período', valor: periodo(planilla) },
    { etiqueta: 'Pago previsto', valor: formatearFecha(planilla.fechaDePago) },
  ];
  if (planilla.totalNeto !== null) detalles.push({ etiqueta: 'Neto', valor: formatearMonto(planilla.totalNeto) });
  return detalles;
}

const detalleDeLaEntrega = (entrega: Planilla['entrega']): DetalleDeRegistro[] =>
  entrega ? [{ etiqueta: entrega.varias ? 'Última entrega' : 'Pagada el', valor: formatearFecha(entrega.fecha) }] : [];

/** Los datos de la ficha; lo que no ha pasado (calculada, aprobada, anulada) no se muestra. */
export function detallesDeLaFicha(planilla: Planilla, nombreDelGrupo: string): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Planilla', valor: `${numeroDePlanilla(planilla)} · ${nombreDelTipoDePlanilla(planilla.tipo)}` },
    { etiqueta: 'Grupo de pago', valor: nombreDelGrupo },
    { etiqueta: 'Período', valor: periodo(planilla) },
    { etiqueta: 'Pago previsto', valor: formatearFecha(planilla.fechaDePago) },
    ...detalleDeLaEntrega(planilla.entrega),
    { etiqueta: 'Fecha de devengo', valor: formatearFecha(planilla.fechaDeDevengo) },
    { etiqueta: 'Mes del IGSS', valor: formatearFecha(planilla.mesDeSeguridadSocial) },
  ];
  const sucesos: [string, string | null][] = [
    ['Calculada', planilla.calculadaEn],
    ['Aprobada', planilla.aprobadaEn],
    ['Anulada', planilla.anuladaEn],
  ];
  for (const [etiqueta, cuando] of sucesos) {
    if (cuando) detalles.push({ etiqueta, valor: formatearFechaHora(cuando) });
  }
  return [...detalles, ...motivosDeLaFicha(planilla)];
}

/** Los motivos que se escribieron al aprobar o anular: quedan a la vista de quien consulte la planilla. */
function motivosDeLaFicha(planilla: Planilla): DetalleDeRegistro[] {
  const motivos: [string, string | null][] = [
    ['Motivo: salario bajo el mínimo', planilla.motivoBajoMinimo],
    ['Motivo: personas sin DPI', planilla.motivoSinDocumento],
    ['Motivo de la anulación', planilla.motivoDeAnulacion],
  ];
  return motivos
    .filter(([, texto]) => texto)
    .map(([etiqueta, texto]) => ({ etiqueta, valor: texto ?? '', largo: true }));
}
