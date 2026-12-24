/** La forma de la hoja de la reunión y cómo se escribe en Markdown. Puro. */
import type { CuentaDeDemo } from '../cuentas-datos.js';

export interface Minuto {
  minutos: string;
  usuario: string;
  abrir: string;
  /** Las cifras de ese momento, leídas de la aplicación y ya escritas. */
  cifras?: string[];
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

const celda = (texto: string): string => texto.replaceAll('|', '/');

const fila = ({ minutos, usuario, abrir, cifras = [] }: Minuto): string =>
  `| ${minutos} | ${usuario ? `\`${usuario}\`` : ''} | ${celda(abrir)} | ${cifras.map(celda).join('<br>')} |`;

function seccionEnTexto({ titulo, usuarios, minutos, aMano }: SeccionDeLaHoja): string[] {
  return [
    ...[`## ${titulo}`, '', ...usuarios.map((usuario) => `- ${usuario}`), ''],
    ...['| Min. | Usuario | Qué abrir | Cifras leídas |', '|---|---|---|---|', ...minutos.map(fila), ''],
    ...(aMano.length > 0 ? ['A mano:', '', ...aMano.map((linea) => `- ${linea}`), ''] : []),
  ];
}

export interface Portada {
  dia: string;
  aviso: string | null;
}

export function hojaEnTexto({ dia, aviso }: Portada, secciones: readonly SeccionDeLaHoja[]): string {
  return [
    ...['# Hoja para la reunión', '', `Demo cargada para el ${dia}.`, ''],
    ...(aviso ? [`**AVISO: ${aviso}**`, ''] : []),
    'La contraseña de todos es la de `DEMO_CONTRASENA`; no se escribe aquí. Las cifras son las de la demo recién',
    'cargada (o repuesta): lo que se registre en vivo las mueve.',
    '',
    ...secciones.flatMap(seccionEnTexto),
  ].join('\n');
}
