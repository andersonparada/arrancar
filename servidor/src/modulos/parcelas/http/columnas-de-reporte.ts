import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

/** Constructores de las columnas de los Excel de reporte: nada se importa, así que ninguna es obligatoria. */
export const dinero = (clave: string, titulo: string): Columna => ({
  clave,
  titulo,
  requerido: false,
  tipo: 'decimal',
});
export const texto = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'texto' });
export const fecha = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'fecha' });
export const entero = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'entero' });
export const siNo = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'siNo' });

/** La línea que el Excel lleva al final cuando el operador solo ve parte de las localidades. */
export const NOTA_DE_ALCANCE = 'Solo las localidades asignadas';

/** Los nombres de las listas cerradas tal como se muestran en los reportes. */
export const ROTULOS = {
  usos: {
    pastoreo: 'Pastoreo',
    cultivo_anual: 'Cultivo anual',
    cultivo_permanente: 'Cultivo permanente',
    plantacion_forestal: 'Plantación forestal',
    bosque: 'Bosque',
    conservacion: 'Conservación',
    infraestructura: 'Infraestructura',
    cedida_a_terceros: 'Cedida a terceros',
    sin_uso: 'Sin uso',
    otro: 'Otro',
  },
  clases: {
    arrendamiento: 'Arrendamiento',
    usufructo: 'Usufructo',
    comodato: 'Comodato',
    aparceria: 'Aparcería o medianía',
    otro: 'Otro',
  },
  lados: { recibido: 'Recibido', otorgado: 'Otorgado' },
  formasDeRenta: { dinero: 'Dinero', especie_cantidad: 'Especie: cantidad', especie_porcentaje: 'Especie: porcentaje' },
  periodicidades: {
    mensual: 'Mensual',
    bimestral: 'Bimestral',
    trimestral: 'Trimestral',
    semestral: 'Semestral',
    anual: 'Anual',
    por_cosecha: 'Por cosecha',
    unica: 'Única',
  },
  quienPagaElIusi: { arrendador: 'Arrendador', arrendatario: 'Arrendatario' },
  estadosDeCuota: { pendiente: 'Pendiente', documentada: 'Documentada', omitida: 'Omitida' },
  titularidades: { propia: 'Propia', copropiedad: 'Copropiedad', de_tercero: 'De tercero' },
  situaciones: { inscrito: 'Inscrito', posesorio: 'Posesorio' },
  categoriasDelIusi: {
    vivienda: 'Vivienda',
    residencial: 'Residencial',
    mixto: 'Mixto',
    comercial: 'Comercial',
    otros: 'Otros',
  },
} as const;

/** El nombre de una opción de lista; si no se conoce, el código tal cual. */
export function rotulo(lista: Readonly<Record<string, string>>, clave: string | null): string | null {
  return clave === null ? null : (lista[clave] ?? clave);
}
