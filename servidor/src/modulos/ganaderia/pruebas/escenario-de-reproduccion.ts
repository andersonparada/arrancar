import { operadorDePrueba } from '../../core/compartido/pruebas/dobles-compartidos.js';
import type {
  SolicitudDeDiagnostico,
  SolicitudDeParto,
  SolicitudDeServicio,
} from '../aplicacion/dto/reproduccion.dto.js';
import { AnularParto } from '../aplicacion/casos-uso/reproduccion/anular-parto.js';
import { DarDeAltaAnimal } from '../aplicacion/casos-uso/animales/dar-de-alta-animal.js';
import {
  EliminarDiagnostico,
  EliminarServicio,
} from '../aplicacion/casos-uso/reproduccion/eliminar-eventos-de-reproduccion.js';
import { RegistrarDestete } from '../aplicacion/casos-uso/reproduccion/registrar-destete.js';
import { RegistrarDiagnostico } from '../aplicacion/casos-uso/reproduccion/registrar-diagnostico.js';
import { RegistrarParto } from '../aplicacion/casos-uso/reproduccion/registrar-parto.js';
import { RegistrarSecado } from '../aplicacion/casos-uso/reproduccion/registrar-secado.js';
import { RegistrarServicio } from '../aplicacion/casos-uso/reproduccion/registrar-servicio.js';
import { ReproduccionDeLaHembra } from '../aplicacion/casos-uso/reproduccion/reproduccion-de-la-hembra.js';
import { altaDePrueba } from './altas-de-prueba.js';
import { dependenciasDeReproduccionEnMemoria } from './dependencias-de-reproduccion-en-memoria.js';

/** El escenario común de las pruebas de reproducción: una vaca de leche, un toro y todos los casos de uso. */
export const operador = operadorDePrueba();

export async function escenario() {
  const base = dependenciasDeReproduccionEnMemoria();
  const alta = new DarDeAltaAnimal(base.dependencias.hato);
  const vaca = (await alta.ejecutar(operador, altaDePrueba('V-1', { proposito: 'leche' }))).animal.id;
  const toro = (
    await alta.ejecutar(operador, altaDePrueba('T-1', { sexo: 'macho', categoria: 'toro', proposito: 'reproductor' }))
  ).animal.id;
  base.servicios.registradoPor = operador.usuarioId;
  base.diagnosticos.registradoPor = operador.usuarioId;
  base.partos.registradoPor = operador.usuarioId;
  return { ...base, vaca, toro, alta, ...casosDeUso(base.dependencias) };
}

function casosDeUso(d: ReturnType<typeof dependenciasDeReproduccionEnMemoria>['dependencias']) {
  return {
    servicio: new RegistrarServicio(d),
    diagnostico: new RegistrarDiagnostico(d),
    parto: new RegistrarParto(d),
    anular: new AnularParto(d),
    secar: new RegistrarSecado(d),
    destetar: new RegistrarDestete(d),
    eliminarServicio: new EliminarServicio(d),
    eliminarDiagnostico: new EliminarDiagnostico(d),
    ficha: new ReproduccionDeLaHembra(d),
  };
}

export const servicio = (hembraId: string, cambios: Partial<SolicitudDeServicio> = {}): SolicitudDeServicio => ({
  hembraId,
  fecha: '2026-09-02',
  tipo: 'monta_natural',
  toroId: null,
  toroExterno: null,
  responsable: null,
  jornadaId: null,
  claveDeCaptura: null,
  ...cambios,
});

export const diagnostico = (
  hembraId: string,
  cambios: Partial<SolicitudDeDiagnostico> = {},
): SolicitudDeDiagnostico => ({
  hembraId,
  fecha: '2026-09-20',
  metodo: 'palpacion',
  resultado: 'prenada',
  diasDeGestacion: 60,
  servicioId: null,
  jornadaId: null,
  claveDeCaptura: null,
  ...cambios,
});

export const parto = (madreId: string, cambios: Partial<SolicitudDeParto> = {}): SolicitudDeParto => ({
  madreId,
  fecha: '2026-09-10',
  tipo: 'normal',
  criasMuertas: 0,
  criasMomificadas: 0,
  servicioId: null,
  claveDeCaptura: null,
  crias: [{ sexo: 'hembra', arete: 'C-1', nombre: null, pesoAlNacerKg: '32.00' }],
  ...cambios,
});
