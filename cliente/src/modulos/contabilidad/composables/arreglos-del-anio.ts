import type { Faltante } from '../servicios/ejercicios.api';
import { nombreDelPeriodo } from './logica-de-cierre';

/** Un lugar donde se arregla algo; solo se ofrece a quien tiene el permiso. */
export interface EnlaceDeArreglo {
  texto: string;
  ruta: { name: string; params?: Record<string, string>; query?: Record<string, string> };
  permiso: string;
}

export const rutaDelAnio = (ejercicio: number) => ({
  name: 'contabilidad.cierre.anio',
  params: { ejercicio: String(ejercicio) },
});

export const enLista = (partes: readonly string[]): string =>
  partes.length < 2 ? (partes[0] ?? '') : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;

/** `2027-11` y `2027-12` del año 2027 son «noviembre y diciembre»; los de otro año dicen el suyo. */
export function mesesEnTexto(claves: readonly string[], ejercicio: number): string {
  const nombres = claves.map((clave) => {
    const [anio = 0, mes = 0] = clave.split('-').map(Number);
    const nombre = nombreDelPeriodo({ ejercicio: anio, mes }).toLowerCase();
    return anio === ejercicio ? nombre.replace(` ${anio}`, '') : nombre;
  });
  return enLista(nombres);
}

const partidasDel = (desde: string, hasta: string, texto: string): EnlaceDeArreglo => ({
  texto,
  ruta: { name: 'contabilidad.partidas', query: { desde, hasta } },
  permiso: 'contabilidad.partidas.ver',
});

const ENLACES_CONTABLES: EnlaceDeArreglo = {
  texto: 'Ir a Enlaces contables',
  ruta: { name: 'contabilidad.enlaces' },
  permiso: 'contabilidad.enlaces.ver',
};

const INICIO: EnlaceDeArreglo = {
  texto: 'Ir a Inicio de la contabilidad',
  ruta: { name: 'contabilidad.inicio' },
  permiso: 'contabilidad.inicio.ver',
};

export interface VistaDeFaltante {
  codigo: string;
  texto: string;
  detalles: string[];
  enlace?: EnlaceDeArreglo;
}

type Vista = Partial<Omit<VistaDeFaltante, 'codigo'>>;

const VISTAS: Partial<Record<string, (faltante: Faltante, ejercicio: number) => Vista>> = {
  meses_sin_cerrar: ({ detalles }, ejercicio) => ({
    texto: `Faltan meses por cerrar: ${mesesEnTexto(detalles?.periodos ?? [], ejercicio)}.`,
    enlace: {
      texto: 'Ir a Cierre de mes',
      ruta: { name: 'contabilidad.cierre' },
      permiso: 'contabilidad.periodos.ver',
    },
  }),
  apertura_sin_armar_para_cerrar: () => ({
    texto: 'Los saldos con que empezó la contabilidad (la apertura) todavía no están armados.',
    enlace: INICIO,
  }),
  partidas_del_cierre_sin_contabilizar: ({ detalles }, ejercicio) => ({
    texto: `Hay ${detalles?.cantidad ?? ''} partida(s) del 31 de diciembre sin contabilizar: contabilícelas o elimínelas.`,
    enlace: partidasDel(`${ejercicio}-12-31`, `${ejercicio}-12-31`, 'Ver las partidas del 31 de diciembre'),
  }),
  faltan_enlaces_del_cierre: ({ detalles }) => ({
    texto: 'Falta decir qué cuentas se usan para cerrar el año.',
    detalles: detalles?.problemas ?? [],
    enlace: ENLACES_CONTABLES,
  }),
  ejercicio_anterior_sin_cerrar: ({ detalles }) =>
    detalles?.ejercicio
      ? {
          enlace: {
            texto: `Ir al cierre de ${detalles.ejercicio}`,
            ruta: rutaDelAnio(detalles.ejercicio),
            permiso: 'contabilidad.ejercicios.cerrar',
          },
        }
      : {},
};

/** Cada cosa que falta, en palabras de quien no sabe contabilidad y con dónde se arregla. */
export const vistaDeFaltante = (faltante: Faltante, ejercicio: number): VistaDeFaltante => ({
  codigo: faltante.codigo,
  texto: faltante.mensaje,
  detalles: [],
  ...VISTAS[faltante.codigo]?.(faltante, ejercicio),
});

const delImpuesto = (ejercicio: number): EnlaceDeArreglo[] => [
  {
    texto: 'Registrar el impuesto (partida de ajuste del 31 de diciembre)',
    ruta: { name: 'contabilidad.partidas.nueva', query: { tipo: 'ajuste', fecha: `${ejercicio}-12-31` } },
    permiso: 'contabilidad.partidas.crear',
  },
  { ...ENLACES_CONTABLES, texto: '¿No tiene cuenta para el impuesto? Elíjala en Enlaces contables' },
];

const delImpuestoDeDiciembre = (ejercicio: number): EnlaceDeArreglo[] => [
  partidasDel(`${ejercicio}-12-01`, `${ejercicio}-12-31`, `Ver las partidas de diciembre de ${ejercicio}`),
  {
    texto: 'Si falta, regístrelo (partida de ajuste del 31 de diciembre)',
    ruta: { name: 'contabilidad.partidas.nueva', query: { tipo: 'ajuste', fecha: `${ejercicio}-12-31` } },
    permiso: 'contabilidad.partidas.crear',
  },
];

/** La empresa activa y si en ella se registran datos fiscales (lo hace un módulo que puede estar apagado). */
export interface EmpresaDelCierre {
  id: string;
  registraDatosFiscales: boolean;
}

const delRegimen = ({ id, registraDatosFiscales }: EmpresaDelCierre): EnlaceDeArreglo[] =>
  registraDatosFiscales
    ? [
        {
          texto: 'Registrar el régimen en los datos de la empresa',
          ruta: { name: 'empresas.ficha', params: { empresaId: id } },
          permiso: 'empresas.editar',
        },
      ]
    : [];

/** A dónde ir por cada hallazgo de la revisión del año. */
export function enlacesDeHallazgo(codigo: string, ejercicio: number, empresa: EmpresaDelCierre): EnlaceDeArreglo[] {
  if (codigo === 'sin_datos_fiscales') return delRegimen(empresa);
  if (codigo === 'impuesto_de_diciembre') return delImpuestoDeDiciembre(ejercicio);
  if (codigo === 'utilidad_sin_isr' || codigo === 'perdida_sin_isr') return delImpuesto(ejercicio);
  if (codigo.startsWith('retiros_')) return [ENLACES_CONTABLES];
  if (codigo.startsWith('apertura_')) return [INICIO];
  if (codigo !== 'registrado_en_el_anio_siguiente') return [];
  const siguiente = ejercicio + 1;
  return [partidasDel(`${siguiente}-01-01`, `${siguiente}-12-31`, `Ver las partidas de ${siguiente}`)];
}
