/** Los reportes de la sección Reportes de Planilla (`docs/modulos/diseno-planilla.md` §13 y §34), tal como el servidor los ofrece. */

export type GrupoDeReportes = 'personal' | 'dinero' | 'descuentos';

export interface DefinicionDeReportePantalla {
  clave: string;
  titulo: string;
  /** Una frase que dice para qué sirve, en la lista de reportes. */
  descripcion: string;
  grupo: GrupoDeReportes;
  /** Todo el reporte es dinero o lleva salarios: sin ver montos el servidor no lo entrega. */
  conMontos: boolean;
  /** Un permiso más que exige exportarlo (entrega DPI, NIT y afiliación). */
  permisoParaExportar?: string;
  /** Lo que se agrega a la descripción solo cuando la empresa lleva Bancos. */
  conBancos?: string;
}

export const TITULOS_DE_GRUPO: Record<GrupoDeReportes, string> = {
  personal: 'Personas y obligaciones',
  dinero: 'Dinero',
  descuentos: 'Descuentos y anticipos',
};

export const CATALOGO_DE_REPORTES_DE_PLANILLA: readonly DefinicionDeReportePantalla[] = [
  {
    clave: 'libro-de-salarios',
    titulo: 'Libro de salarios (equivalente)',
    descripcion: 'Las columnas del libro del MINTRAB por trabajador y período.',
    grupo: 'personal',
    conMontos: true,
    permisoParaExportar: 'planilla.trabajadores.ver',
  },
  {
    clave: 'resumen-del-igss',
    titulo: 'Resumen del IGSS del mes',
    descripcion: 'La base y las cuotas de cada trabajador afiliado.',
    grupo: 'personal',
    conMontos: true,
    permisoParaExportar: 'planilla.trabajadores.ver',
  },
  {
    clave: 'datos-incompletos',
    titulo: 'Trabajadores con datos incompletos',
    descripcion: 'Quiénes no tienen DPI, NIT, sexo o fecha de nacimiento, y desde cuándo.',
    grupo: 'personal',
    conMontos: false,
  },
  {
    clave: 'cuadrillas',
    titulo: 'Cuadrillas y sus jornadas',
    descripcion: 'Cada jornada, sus personas y, del contratista, lo que se espera en su factura.',
    grupo: 'personal',
    conMontos: false,
  },
  {
    clave: 'trabajo-por-dia',
    titulo: 'Trabajo por día',
    descripcion: 'Lo anotado en El día de la cuadrilla: fecha, persona, labor, lugar y cantidad.',
    grupo: 'personal',
    conMontos: false,
  },
  {
    clave: 'complementos',
    titulo: 'Quién necesitó complemento',
    descripcion: 'En qué labor no se alcanzó el mínimo o el jornal: para revisar un precio bajo.',
    grupo: 'dinero',
    conMontos: true,
  },
  {
    clave: 'contingencia-laboral',
    titulo: 'Contingencia laboral',
    descripcion: 'Lo que la empresa debe revisar o corregir para estar en regla, a la fecha final.',
    grupo: 'personal',
    conMontos: false,
  },
  {
    clave: 'finiquitos-del-periodo',
    titulo: 'Finiquitos del período',
    descripcion: 'Lo liquidado por trabajador, causa y prestación.',
    grupo: 'personal',
    conMontos: true,
  },
  {
    clave: 'costo-de-la-mano-de-obra',
    titulo: 'Costo de la mano de obra',
    descripcion: 'Cuánto cuesta el trabajo por área, localidad y destino.',
    grupo: 'dinero',
    conMontos: true,
  },
  {
    clave: 'saldos-de-provisiones',
    titulo: 'Saldos de provisiones y de descuentos',
    descripcion: 'Aguinaldo, Bono 14, vacaciones e indemnización acumulados por trabajador.',
    grupo: 'dinero',
    conMontos: true,
  },
  {
    clave: 'sueldos-pagados-y-por-pagar',
    titulo: 'Sueldos pagados y por pagar',
    descripcion: 'Lo pagado por planilla y forma de pago y lo que falta.',
    conBancos: 'También los retiros de efectivo abiertos.',
    grupo: 'dinero',
    conMontos: true,
  },
  {
    clave: 'isr-retenido-por-mes',
    titulo: 'ISR retenido por mes',
    descripcion: 'Lo retenido, lo pagado a la SAT y la diferencia, para la declaración.',
    grupo: 'dinero',
    conMontos: true,
  },
  {
    clave: 'sueldos-no-deducibles',
    titulo: 'Sueldos no deducibles por falta de planilla del IGSS',
    descripcion: 'Por mes, los sueldos de quienes no cotizan: ajuste de la conciliación del ISR.',
    grupo: 'dinero',
    conMontos: true,
  },
  {
    clave: 'descuentos-condonados',
    titulo: 'Descuentos condonados',
    descripcion: 'Lo perdonado, lo ya aplicado en planillas y lo que sigue pendiente.',
    grupo: 'descuentos',
    conMontos: true,
  },
  {
    clave: 'registrado-y-pagado-por-la-misma-persona',
    titulo: 'Registrado y pagado por la misma persona',
    descripcion: 'Quién registró y también entregó, pagó o recibió el dinero.',
    grupo: 'descuentos',
    conMontos: true,
  },
  {
    clave: 'anticipos-por-pagar',
    titulo: 'Anticipos por pagar',
    descripcion: 'Los que esperan la entrega, desde hace cuántos días y si ya pasaron el plazo.',
    grupo: 'descuentos',
    conMontos: true,
  },
  {
    clave: 'reintegros-por-pagar',
    titulo: 'Reintegros por pagar',
    descripcion: 'Lo que la empresa le debe devolver a las personas.',
    grupo: 'descuentos',
    conMontos: true,
  },
  {
    clave: 'novedades-de-descuentos-sin-tomar',
    titulo: 'Condonaciones y reintegros sin planilla',
    descripcion: 'De personas con la relación terminada: ninguna planilla ordinaria los tomará.',
    grupo: 'descuentos',
    conMontos: true,
  },
];

/** El reporte de esa clave; `undefined` si la dirección trae una que no existe. */
export const reporteDeLaClave = (clave: string): DefinicionDeReportePantalla | undefined =>
  CATALOGO_DE_REPORTES_DE_PLANILLA.find((reporte) => reporte.clave === clave);

/** La frase que describe el reporte, con lo de Bancos solo si la empresa lo lleva. */
export const descripcionDelReporte = (reporte: DefinicionDeReportePantalla, bancosActivo: boolean): string =>
  bancosActivo && reporte.conBancos ? `${reporte.descripcion} ${reporte.conBancos}` : reporte.descripcion;

type Puede = (permiso: string) => boolean;

/** Los reportes que esta persona puede abrir: los de dinero piden ver montos. */
export const reportesVisibles = (puede: Puede): DefinicionDeReportePantalla[] =>
  CATALOGO_DE_REPORTES_DE_PLANILLA.filter((reporte) => !reporte.conMontos || puede('planilla.montos.ver'));

/** Exportar pide su permiso y, en el libro de salarios y el resumen del IGSS, también ver trabajadores. */
export const puedeExportarElReporte = (reporte: DefinicionDeReportePantalla, puede: Puede): boolean =>
  puede('planilla.reportes.exportar') && (!reporte.permisoParaExportar || puede(reporte.permisoParaExportar));
