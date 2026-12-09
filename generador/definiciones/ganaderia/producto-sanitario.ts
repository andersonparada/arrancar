import { decimal, definirRecurso, entero, lista, texto } from '../../src/definicion/indice.js';

/**
 * Producto sanitario (vacuna, desparasitante, antibiótico…) con sus días de retiro. El artículo de Inventarios
 * al que se liga es de otro módulo y se completa a mano (`docs/modulos/diseno-ganaderia.md` §5.4). Genere su código con:
 *   npm run generar -- recurso ganaderia/producto-sanitario
 */
export const recurso = definirRecurso({
  modulo: 'ganaderia',
  entidad: 'ProductoSanitario',
  plural: 'ProductosSanitarios',
  textos: { singular: 'producto sanitario', plural: 'productos sanitarios' },
  genero: 'masculino',
  alcance: 'empresa',
  pantalla: 'catalogo',
  seccion: 'administracion',
  icono: 'Syringe',
  baja: 'inactivar',
  campos: {
    nombre: texto({ requerido: true, unico: true, largoMaximo: 120 }),
    tipo: lista(
      {
        vacuna: 'Vacuna',
        desparasitante: 'Desparasitante',
        antibiotico: 'Antibiótico',
        antiinflamatorio: 'Antiinflamatorio',
        vitamina: 'Vitamina',
        hormonal: 'Hormonal',
        otro: 'Otro',
      },
      { requerido: true },
    ),
    principioActivo: texto({ largoMaximo: 120 }),
    diasDeRetiroDeLeche: entero({ requerido: true, minimo: 0, maximo: 365 }),
    diasDeRetiroDeCarne: entero({ requerido: true, minimo: 0, maximo: 365 }),
    dosisSugerida: decimal({ decimales: 3 }),
    unidadDeDosis: lista({ ml: 'ml', cc: 'cc', g: 'g', mg: 'mg', dosis: 'Dosis', tableta: 'Tableta', otra: 'Otra' }),
  },
});
