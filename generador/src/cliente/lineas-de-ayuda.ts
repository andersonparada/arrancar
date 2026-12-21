import type { DefinicionDeRecurso } from '../definicion/definir-recurso.js';

/** Un hueco de texto para que quien programa lo complete: el borrador sirve, pero se revisa. */
const COMPLETAR = '// Completar: qué hace la pantalla, quién la usa y qué debe tener lista antes.';

/** La ayuda de la lista (y de la ficha, si el recurso es de pantalla completa) con su borrador de pasos. */
export function lineasDeAyuda(definicion: DefinicionDeRecurso, valores: Record<string, string>): string[] {
  const { plural, tituloNuevo, LosPlural, laEmpresaOCuenta, Entidad, delSingular } = valores;
  const lista = [
    `${plural}: {`,
    `  ${COMPLETAR}`,
    `  para: '${LosPlural} de ${laEmpresaOCuenta}.',`,
    '  pasos: [',
    `    'Pulse «${tituloNuevo}».',`,
    "    'Complete los datos obligatorios y guarde.',",
    '  ],',
    '},',
  ];
  if (definicion.pantalla !== 'completa') return lista;
  const ficha = [
    `fichaDe${Entidad}: {`,
    `  ${COMPLETAR}`,
    `  para: 'Datos ${delSingular}.',`,
    "  pasos: ['Pulse Editar para corregir los datos.'],",
    '},',
  ];
  return [...lista, ...ficha];
}

/** El estado vacío de la lista: título, qué hacer primero y el texto del botón de crear. */
export function lineasDeVacio(valores: Record<string, string>): string[] {
  const { plural, pluralTexto, unSingular, o } = valores;
  return [
    `${plural}: {`,
    `  titulo: 'Todavía no hay ${pluralTexto}',`,
    `  descripcion: 'Cree ${unSingular} para empezar.',`,
    `  accion: 'Crear ${o === 'a' ? 'la primera' : 'el primero'}',`,
    '},',
  ];
}
