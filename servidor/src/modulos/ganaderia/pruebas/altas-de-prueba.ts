import type { SolicitudDeAltaDeAnimal } from '../aplicacion/dto/solicitudes-de-animal.dto.js';

const VACA_DE_LA_FINCA: Omit<SolicitudDeAltaDeAnimal, 'arete'> = {
  diio: null,
  nombre: null,
  especie: 'bovino',
  sexo: 'hembra',
  castrado: false,
  razaId: null,
  detalleDeRaza: null,
  fechaDeNacimiento: '2022-03-01',
  nacimientoEstimado: false,
  madreId: null,
  padreId: null,
  padreExterno: null,
  registroGenealogico: null,
  observaciones: null,
  origen: 'inventario_inicial',
  detalleDeOrigen: null,
  categoria: 'vaca',
  proposito: 'cria',
  localidadId: 'finca',
  parcelaId: null,
  fechaDeAlta: '2026-09-01',
  fierroId: null,
  fierroAjeno: 'Fierro X',
  propiedad: 'propio',
  propietarioId: null,
  propietario: null,
  porcentajePropio: null,
};

/** La solicitud de alta de una vaca de la finca de prueba; `cambios` pisa lo que la prueba necesite. */
export const altaDePrueba = (
  arete: string,
  cambios: Partial<SolicitudDeAltaDeAnimal> = {},
): SolicitudDeAltaDeAnimal => ({
  ...VACA_DE_LA_FINCA,
  arete,
  ...cambios,
});
