import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import { CATALOGO_DE_ESPECIES, ESPECIES_MANEJADAS, seLlevaPorAnimal, type Especie } from '../dominio/especies.js';

/** La raza es de un animal: las especies que solo van por cabezas no la llevan. */
const opcionesDeEspecie = (especies: readonly Especie[]) =>
  Object.fromEntries(
    especies.filter(seLlevaPorAnimal).map((especie) => [especie, CATALOGO_DE_ESPECIES[especie].nombre]),
  );

/** Las columnas del Excel de las razas: los mismos datos del formulario, en el mismo orden. */
export const columnasDeRazas = (especies: readonly Especie[] = ESPECIES_MANEJADAS): Columna[] => [
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  {
    clave: 'especie',
    titulo: 'Especie',
    requerido: true,
    tipo: 'lista',
    opciones: opcionesDeEspecie(especies),
  },
  { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
];
