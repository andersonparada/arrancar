import type { DefinicionDeRecurso } from '../definicion/definir-recurso.js';
import { literal } from './literal.js';

/** Un hueco de texto para quien programa: el borrador sirve, pero se revisa (§2.2: de 3 a 6 pasos, y el género «un/una»). */
const COMPLETAR =
  '// Completar: qué hace la pantalla, quién la usa y qué debe tener lista antes; de 3 a 6 pasos; revisar el género.';

/** Una entrada de `AYUDA_<M>` o `VACIOS_<M>`: su llave y las líneas que se insertan. */
export interface EntradaDeAyuda {
  llave: string;
  lineas: string[];
}

function borrador(llave: string, para: string, pasos: string[]): EntradaDeAyuda {
  return {
    llave,
    lineas: [
      `${llave}: {`,
      `  ${COMPLETAR}`,
      `  para: ${literal(para)},`,
      '  pasos: [',
      ...pasos.map((paso) => `    ${literal(paso)},`),
      '  ],',
      '},',
    ],
  };
}

/** Los borradores de ayuda de la lista y, si el recurso es de pantalla completa, de su ficha y su formulario. */
export function entradasDeAyuda(definicion: DefinicionDeRecurso, valores: Record<string, string>): EntradaDeAyuda[] {
  const { plural, tituloNuevo, LosPlural, laEmpresaOCuenta, Entidad, delSingular } = valores;
  const lista = borrador(plural ?? '', `${LosPlural} de ${laEmpresaOCuenta}.`, [
    `Pulse «${tituloNuevo}».`,
    'Complete los datos obligatorios y guarde.',
    'Revise que quede en la lista.',
  ]);
  if (definicion.pantalla !== 'completa') return [lista];
  return [
    lista,
    borrador(`fichaDe${Entidad}`, `Datos ${delSingular}.`, [
      'Revise los datos del registro.',
      'Pulse Editar para corregirlos.',
      'Guarde los cambios.',
    ]),
    borrador(`formularioDe${Entidad}`, `Registre o corrija los datos ${delSingular}.`, [
      'Complete los datos obligatorios.',
      'Revise los demás datos.',
      'Pulse Guardar.',
    ]),
  ];
}

/** El estado vacío de la lista: título, qué hacer primero y el texto del botón de crear. */
export function entradaDeVacio(valores: Record<string, string>): EntradaDeAyuda {
  const { plural, pluralTexto, unSingular, o } = valores;
  return {
    llave: plural ?? '',
    lineas: [
      `${plural}: {`,
      `  titulo: ${literal(`Todavía no hay ${pluralTexto}`)},`,
      `  descripcion: ${literal(`Cree ${unSingular} para empezar.`)},`,
      `  accion: ${literal(`Crear ${o === 'a' ? 'la primera' : 'el primero'}`)},`,
      '},',
    ],
  };
}
