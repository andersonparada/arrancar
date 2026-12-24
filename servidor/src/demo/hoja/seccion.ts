/** La forma de la hoja de la reunión y cómo se escribe en Markdown: una lista corta por minuto. Puro. */
import type { CuentaDeDemo } from '../cuentas-datos.js';

export interface Minuto {
  minutos: string;
  usuario: string;
  titulo: string;
  /** Qué hacer, en orden: el camino del menú, a quién elegir y qué escribir. */
  pasos: string[];
  /** Las cifras de ese momento, leídas de la aplicación y ya escritas. */
  cifras?: string[];
  /** Lo que se le dice al cliente. */
  decir?: string;
}

export interface SeccionDeLaHoja {
  titulo: string;
  usuarios: string[];
  minutos: Minuto[];
  /** Para si preguntan, o para tener a mano. */
  aMano: string[];
}

/** Quién entra y a qué, sin contraseñas. */
export function usuariosDe({ propietario, empleados, empresas }: CuentaDeDemo): string[] {
  const todas = empresas.map(({ nombre }) => nombre).join(', ');
  return [
    `\`${propietario.usuario}\` (Propietario): ${todas}`,
    ...empleados.map(
      ({ usuario, rol, empresas: suyas }) =>
        `\`${usuario}\` (${rol}): ${suyas.map((i) => empresas[i]!.nombre).join(', ')}`,
    ),
  ];
}

function minutoEnTexto({ minutos, usuario, titulo, pasos, cifras = [], decir }: Minuto): string[] {
  return [
    ...[`### Min. ${minutos} · ${titulo} (\`${usuario}\`)`, ''],
    ...[...pasos.map((paso, i) => `${i + 1}. ${paso}`), ''],
    ...(cifras.length > 0 ? ['Cifras:', '', ...cifras.map((cifra) => `- ${cifra}`), ''] : []),
    ...(decir ? [`Diga: “${decir}”`, ''] : []),
  ];
}

function seccionEnTexto({ titulo, usuarios, minutos, aMano }: SeccionDeLaHoja): string[] {
  return [
    ...[`## ${titulo}`, '', ...usuarios.map((usuario) => `- ${usuario}`), ''],
    ...minutos.flatMap(minutoEnTexto),
    ...(aMano.length > 0 ? ['### A mano', '', ...aMano.map((linea) => `- ${linea}`), ''] : []),
  ];
}

export interface Portada {
  dia: string;
  aviso: string | null;
}

/** Lo primero que se lee: si ese día sirve para enseñar. */
function veredicto({ dia, aviso }: Portada): string[] {
  const fecha = dia.split('-').reverse().join('/');
  if (!aviso) return [`**SÍ sirve para enseñar: la demo se cargó para el ${fecha}.**`];
  const motivo = aviso.replace(/^No sirve para enseñar: /, '');
  return [
    `**NO sirve para enseñar. ${motivo.charAt(0).toUpperCase()}${motivo.slice(1)}**`,
    '',
    `Se cargó para el ${fecha}: úsela solo para ensayar. Para la reunión, cargue la demo ese mismo día, un día de trabajo completo entre el 04/01/2027 y el 31/01/2027.`,
  ];
}

export function hojaEnTexto(portada: Portada, secciones: readonly SeccionDeLaHoja[]): string {
  return [
    ...['# Hoja para la reunión', '', ...veredicto(portada), ''],
    'Cómo leerla: entre «» va lo que está escrito en la pantalla; entre “ ”, lo que se dice. El menú se abre por módulo y',
    'sección; a quien solo ve una sección de un módulo no le sale el nombre de la sección.',
    'La contraseña de todos es la de `DEMO_CONTRASENA`; no se escribe aquí. Las cifras son las de la demo recién',
    'cargada (o repuesta): lo que se registre en vivo las mueve.',
    '',
    ...secciones.flatMap(seccionEnTexto),
  ].join('\n');
}
