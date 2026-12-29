import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Faltante, RevisionDelAnio } from '../servicios/ejercicios.api';
import type { ClaveDePeriodo, Periodo } from '../servicios/periodos.api';
import { MES_DE_CIERRE, nombreDelPeriodo } from './logica-de-cierre';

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

export const TEXTO_DE_LA_TARJETA =
  'Al terminar el año se deja lista la ganancia o pérdida y se empieza el nuevo en cero. Hágalo cuando su contador ' +
  'haya revisado los números y antes de declarar el impuesto sobre la renta.';

/** Desde febrero se recuerda el plazo de los libros; `hoy` es `AAAA-MM-DD`. */
export function recordatorioDeLibros(ejercicio: number, hoy: string): string {
  if (hoy < `${ejercicio + 1}-02-01`) return '';
  if (hoy > `${ejercicio + 1}-03-31`)
    return `El año ${ejercicio} sigue sin cerrar y los libros ya van atrasados: ciérrelo cuanto antes.`;
  return `Cierre ${ejercicio} antes del 31 de marzo para no atrasar los libros.`;
}

const enLista = (partes: readonly string[]): string =>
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

/** A dónde ir por cada hallazgo de la revisión del año. */
export function enlacesDeHallazgo(codigo: string, ejercicio: number): EnlaceDeArreglo[] {
  if (codigo === 'utilidad_sin_isr' || codigo === 'perdida_sin_isr') return delImpuesto(ejercicio);
  if (codigo.startsWith('retiros_')) return [ENLACES_CONTABLES];
  if (codigo.startsWith('apertura_')) return [INICIO];
  if (codigo !== 'registrado_en_el_anio_siguiente') return [];
  const siguiente = ejercicio + 1;
  return [partidasDel(`${siguiente}-01-01`, `${siguiente}-12-31`, `Ver las partidas de ${siguiente}`)];
}

const monto = (valor: string): string => formatearMonto(Math.abs(Number(valor)));

const esPerdida = (revision: RevisionDelAnio): boolean =>
  revision.cifras.some(({ etiqueta }) => etiqueta === 'Pérdida del año');

function aCapital({ retiros, cambio }: NonNullable<RevisionDelAnio['enCapital']>): string {
  const retiro = Number(retiros) > 0 ? `Usted retiró ${monto(retiros)}. ` : '';
  const efecto =
    Number(cambio) === 0
      ? 'Su capital queda igual'
      : `Su capital ${Number(cambio) > 0 ? 'sube' : 'baja'} ${monto(cambio)}`;
  return `${retiro}${efecto}. Así lo definió en Enlaces contables.`;
}

/** A dónde va la ganancia o pérdida (§9): se dice siempre. */
export function fraseDelDestino(revision: RevisionDelAnio): string {
  if (revision.enCapital) return aCapital(revision.enCapital);
  if (revision.destino === null) return '';
  const perdida = esPerdida(revision);
  const va = `La ${perdida ? 'pérdida' : 'ganancia'} irá a Resultados acumulados.`;
  if (revision.tipoDePersona !== 'individual') return va;
  return `${va} Si la quiere en su capital, elija la cuenta en Enlaces contables.`;
}

export const textoDeConfirmacionDelAnio = (revision: RevisionDelAnio): string => {
  const { ejercicio } = revision;
  const resultado = revision.cifras.find(({ clave }) => clave === 'resultado');
  return [
    resultado ? `${resultado.etiqueta}: ${formatearMonto(resultado.valor)}. ${fraseDelDestino(revision)}` : '',
    `Se cierra ${ejercicio} y no se podrán registrar partidas de ese año.`,
    `Si aparece algo, puede reabrirlo con un motivo. Si para entonces ya cerró meses de ${ejercicio + 1}, ` +
      'reábralos antes, uno por uno, del más reciente hacia atrás. Lo que ya se imprimió en definitivo no se reabre.',
  ]
    .filter(Boolean)
    .join('\n\n');
};

export const textoDeReaperturaDelAnio = (ejercicio: number): string =>
  `Se deshace el cierre de ${ejercicio} y tendrá que cerrarlo otra vez. Si ya presentó la declaración anual del ` +
  'impuesto sobre la renta, consulte a su contador antes: quizá deba rectificarla.';

/** El orden de los períodos: el año y, dentro de él, el mes (el 13 va al final). */
const orden = ({ ejercicio, mes }: ClaveDePeriodo): number => ejercicio * 100 + mes;

export interface PasosParaReabrir {
  /** Los que hay que reabrir antes, del más reciente al más antiguo. */
  antes: ClaveDePeriodo[];
  /** Si alguno ya es definitivo (impreso), no se puede llegar. */
  definitivo: ClaveDePeriodo | null;
}

/** Se reabre mes a mes: qué hay cerrado después del cierre de ese año. Si el propio cierre ya es definitivo, nada. */
export function pasosParaReabrir(periodos: readonly Periodo[], ejercicio: number): PasosParaReabrir {
  const limite = orden({ ejercicio, mes: MES_DE_CIERRE });
  const elCierre = periodos.find((p) => orden(p) === limite);
  if (elCierre?.estado === 'definitivo') return { antes: [], definitivo: elCierre };
  const despues = periodos
    .filter((p) => orden(p) > limite && p.estado !== 'abierto')
    .sort((a, b) => orden(b) - orden(a));
  return { antes: despues, definitivo: despues.find((p) => p.estado === 'definitivo') ?? null };
}

/** Lo que se dice de un año cerrado que todavía no se puede reabrir; vacío si no hay nada antes. */
export function comoReabrir(pasos: PasosParaReabrir, ejercicio: number): string {
  if (pasos.definitivo?.ejercicio === ejercicio)
    return (
      `${ejercicio} ya se imprimió en definitivo y no se reabre: lo que falte se corrige en el año abierto, ` +
      'contra Ajustes de ejercicios anteriores.'
    );
  if (pasos.definitivo)
    return `No se puede reabrir ${ejercicio}: ${nombreDelPeriodo(pasos.definitivo).toLowerCase()} ya se imprimió en definitivo.`;
  if (pasos.antes.length === 0) return '';
  const lista = enLista(pasos.antes.map((p) => nombreDelPeriodo(p).toLowerCase()));
  return (
    `Para reabrir ${ejercicio} reabra antes, uno por uno y en este orden, lo que cerró después: ${lista}. ` +
    'Se hace en Cierre de mes.'
  );
}
