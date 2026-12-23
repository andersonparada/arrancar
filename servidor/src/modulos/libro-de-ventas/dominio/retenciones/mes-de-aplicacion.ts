/** Las dos formas de escoger el mes en que se resta una retención de IVA (LV-9). */
export const OPCIONES_DE_MES = ['factura', 'constancia'] as const;
export type MesDeAplicacion = (typeof OPCIONES_DE_MES)[number];

/** Con clientes privados que son agentes, la ley pide el mes de la factura (respuesta del dueño, 2026-12-23). */
export const MES_POR_OMISION_DE_LOS_PRIVADOS: MesDeAplicacion = 'factura';
/** El Estado retiene al tramitar el pago: su constancia llega después de la factura. */
export const MES_POR_OMISION_DEL_SECTOR_PUBLICO: MesDeAplicacion = 'constancia';

/** Lo que la empresa escogió para cada clase de cliente. */
export interface ReglasDelMes {
  privados: MesDeAplicacion;
  sectorPublico: MesDeAplicacion;
}
