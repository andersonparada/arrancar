import { RevisorDelCierre } from '../aplicacion/casos-uso/cierre/revisor-del-cierre.js';
import { CierresEnMemoria } from './dobles-de-cierre.js';
import {
  PublicadorEventosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import { AuditoriaEnMemoria } from '../../core/compartido/pruebas/dobles-compartidos.js';
import { ConsultarBalanceDeLeche, ListarOrdenos } from '../aplicacion/casos-uso/leche/consultar-leche.js';
import { CorregirControlLechero } from '../aplicacion/casos-uso/leche/corregir-control-lechero.js';
import { CorregirOrdeno } from '../aplicacion/casos-uso/leche/corregir-ordeno.js';
import type {
  DependenciasDeControles,
  DependenciasDeOrdenos,
} from '../aplicacion/casos-uso/leche/dependencias-de-leche.js';
import { EliminarControlLechero } from '../aplicacion/casos-uso/leche/eliminar-control-lechero.js';
import { EliminarOrdeno } from '../aplicacion/casos-uso/leche/eliminar-ordeno.js';
import { RegistrarControlesLecheros } from '../aplicacion/casos-uso/leche/registrar-controles-lecheros.js';
import { RegistrarControlLechero } from '../aplicacion/casos-uso/leche/registrar-control-lechero.js';
import { RegistrarOrdeno } from '../aplicacion/casos-uso/leche/registrar-ordeno.js';
import type { SolicitudDeControl, SolicitudDeOrdeno } from '../aplicacion/dto/leche.dto.js';
import { ConfiguracionDeGanaderiaFija } from './dobles-de-ganaderia.js';
import {
  ConfiguracionDeLecheFija,
  ConsultasDeLecheEnMemoria,
  ControlesEnMemoria,
  OrdenosEnMemoria,
  PermisosFijos,
  RegimenFijo,
} from './dobles-de-leche.js';
import { escenario as escenarioDeSanidad, operador } from './escenario-de-sanidad.js';

export { operador };

type EscenarioDeSanidadListo = Awaited<ReturnType<typeof escenarioDeSanidad>>;

/** Los dobles de la leche, en memoria. */
function doblesDeLeche() {
  const ordenos = new OrdenosEnMemoria(operador.usuarioId);
  const controles = new ControlesEnMemoria(operador.usuarioId);
  return {
    ordenos,
    controles,
    cierres: new CierresEnMemoria(),
    consultas: new ConsultasDeLecheEnMemoria(ordenos, controles),
    auditoria: new AuditoriaEnMemoria(),
    publicador: new PublicadorEventosEnMemoria(),
    regimen: new RegimenFijo(true),
    configuracionDeLeche: new ConfiguracionDeLecheFija(true),
    permisos: new PermisosFijos([]),
  };
}

type DoblesDeLeche = ReturnType<typeof doblesDeLeche>;

const dependenciasDeOrdenos = (dobles: DoblesDeLeche, sanidad: EscenarioDeSanidadListo): DependenciasDeOrdenos => ({
  unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
  consultas: dobles.consultas,
  auditoria: dobles.auditoria,
  reloj: new RelojFijo('2026-12-01'),
  aplicaciones: sanidad.aplicaciones,
  repositorio: dobles.ordenos,
  localidades: { exigir: async () => {}, listar: async () => [] },
  terceros: { nombreDe: async () => 'Lácteos del Sur, S. A.' },
  configuracion: new ConfiguracionDeGanaderiaFija(),
  regimen: dobles.regimen,
  publicadorDeEventos: dobles.publicador,
  cierre: new RevisorDelCierre(dobles.cierres),
});

const sinJornadas = {
  buscar: async () => null,
  agregar: async () => {},
  guardar: async () => {},
  eliminar: async () => {},
};

const dependenciasDeControles = (dobles: DoblesDeLeche, sanidad: EscenarioDeSanidadListo): DependenciasDeControles => ({
  unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
  consultas: dobles.consultas,
  auditoria: dobles.auditoria,
  reloj: new RelojFijo('2026-12-01'),
  aplicaciones: sanidad.aplicaciones,
  repositorio: dobles.controles,
  animales: sanidad.base.repositorio,
  jornadas: sinJornadas,
  configuracion: dobles.configuracionDeLeche,
  permisos: dobles.permisos,
});

/**
 * Dos vacas, tres productos sanitarios (el de Ivermectina deja 3 días de retiro de leche) y los casos de uso de la
 * leche, todo en memoria. Hoy es 2026-12-01 y el control por hembra está encendido.
 */
export async function escenario() {
  const sanidad = await escenarioDeSanidad();
  const dobles = doblesDeLeche();
  const deOrdenos = dependenciasDeOrdenos(dobles, sanidad);
  const deControles = dependenciasDeControles(dobles, sanidad);
  return {
    sanidad,
    ...dobles,
    registrarOrdeno: new RegistrarOrdeno(deOrdenos),
    corregirOrdeno: new CorregirOrdeno(deOrdenos),
    eliminarOrdeno: new EliminarOrdeno(deOrdenos),
    listarOrdenos: new ListarOrdenos(deOrdenos),
    balance: new ConsultarBalanceDeLeche(deOrdenos),
    registrarControl: new RegistrarControlLechero(deControles),
    registrarControlesEnSerie: new RegistrarControlesLecheros(deControles),
    corregirControl: new CorregirControlLechero(deControles),
    eliminarControl: new EliminarControlLechero(deControles),
  };
}

export type EscenarioDeLeche = Awaited<ReturnType<typeof escenario>>;

/** La solicitud de un ordeño de 100 litros que cuadra; `cambios` pisa lo que la prueba necesite. */
export const solicitudDeOrdeno = (cambios: Partial<SolicitudDeOrdeno> = {}): SolicitudDeOrdeno => ({
  localidadId: 'finca',
  fecha: '2026-11-20',
  especie: 'bovino',
  turno: 'manana',
  hembrasOrdenadas: 12,
  litrosTotales: '100',
  litrosEntregados: '80',
  litrosATerneros: '10',
  litrosConsumoInterno: '5',
  litrosDescartados: '3',
  litrosMerma: '2',
  observaciones: null,
  entregas: [{ compradorId: 'planta', comprador: null, litros: '80', referencia: 'B-1' }],
  claveDeCaptura: null,
  ...cambios,
});

/** La solicitud del control de una hembra; `cambios` pisa lo que la prueba necesite. */
export const solicitudDeControl = (
  hembraId: string,
  cambios: Partial<SolicitudDeControl> = {},
): SolicitudDeControl => ({
  hembraId,
  fecha: '2026-11-20',
  litros: '14.5',
  destino: 'venta',
  jornadaId: null,
  claveDeCaptura: null,
  forzarRetiro: null,
  ...cambios,
});
