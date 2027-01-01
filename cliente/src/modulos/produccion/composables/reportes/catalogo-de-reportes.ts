/** Los reportes que se ofrecen a cada quien. El servidor vuelve a revisar permisos y módulos. */
export interface AccesoAReportes {
  puede: (permiso: string) => boolean;
  moduloActivo: (clave: string) => boolean;
}

export interface ReporteOfrecido {
  clave: string;
  titulo: string;
  descripcion: string;
  /** Lleva dinero: pide además `produccion.costos.ver`. */
  conMontos: boolean;
  /** Solo existe con ese módulo encendido. */
  requiereModulo?: string;
  /** Lo que se suma a la descripción cuando la empresa vende. */
  siSeVende?: string;
}

const CATALOGO: readonly ReporteOfrecido[] = [
  {
    clave: 'costo-y-margen',
    titulo: 'Costo y margen',
    descripcion: 'Cuánto costó cada cosa que se hizo.',
    siSeVende: 'Y cuánto se ganó al venderla.',
    conMontos: true,
  },
  {
    clave: 'esperado-contra-real',
    titulo: 'Esperado contra real',
    descripcion: 'Lo que debió salir de cada lote y de cada ingrediente, contra lo que salió.',
    conMontos: false,
  },
  {
    clave: 'rendimiento',
    titulo: 'Rendimiento de los lotes',
    descripcion: 'De los lotes que dan varios productos: lo que entró, lo que salió y la merma contra lo normal.',
    conMontos: false,
  },
  {
    clave: 'estado-de-costo',
    titulo: 'Estado de costo de producción',
    descripcion: 'De los ingredientes, sueldos y gas al costo de lo que se hizo y lo que queda.',
    conMontos: true,
  },
  {
    clave: 'tope-del-mes',
    titulo: 'Tope del mes',
    descripcion: 'Que no se cargue a lo hecho más sueldos y gastos de los que hubo.',
    conMontos: true,
    requiereModulo: 'contabilidad',
  },
];

const existe = ({ requiereModulo }: ReporteOfrecido, { moduloActivo }: AccesoAReportes) =>
  !requiereModulo || moduloActivo(requiereModulo);

/** El reporte, si existe para esta empresa (tenga o no permiso de verlo). */
export function reporteDe(clave: string, acceso: AccesoAReportes): ReporteOfrecido | null {
  const reporte = CATALOGO.find((uno) => uno.clave === clave && existe(uno, acceso));
  if (!reporte) return null;
  const vende = reporte.siSeVende && acceso.moduloActivo('cuentas-por-cobrar');
  return vende ? { ...reporte, descripcion: `${reporte.descripcion} ${reporte.siSeVende}` } : reporte;
}

export const puedeVerElReporte = (reporte: ReporteOfrecido, { puede }: AccesoAReportes): boolean =>
  !reporte.conMontos || puede('produccion.costos.ver');

export const reportesVisibles = (acceso: AccesoAReportes): ReporteOfrecido[] =>
  CATALOGO.flatMap(({ clave }) => reporteDe(clave, acceso) ?? []).filter((uno) => puedeVerElReporte(uno, acceso));
