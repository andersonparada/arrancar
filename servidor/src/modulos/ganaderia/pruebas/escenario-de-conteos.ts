import type { LibroDeLoteDto } from '../aplicacion/dto/movimiento-de-lote.dto.js';
import { LotesEnMemoria, PertenenciasEnMemoria } from './dobles-de-lotes.js';
import { MovimientosEnMemoria } from './dobles-de-movimientos.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { ResultadoDeBaja, SolicitudDeBaja } from '../aplicacion/dto/baja.dto.js';
import type { SolicitudDeConteo, SolicitudDeLineaDeConteo } from '../aplicacion/dto/conteo.dto.js';
import { DarDeAltaAnimal } from '../aplicacion/casos-uso/animales/dar-de-alta-animal.js';
import { RevisorDelCierre } from '../aplicacion/casos-uso/cierre/revisor-del-cierre.js';
import { AbrirConteo } from '../aplicacion/casos-uso/conteos/abrir-conteo.js';
import {
  AnotarAnimalContado,
  ListarAnimalesVistosDelConteo,
  QuitarAnimalContado,
} from '../aplicacion/casos-uso/conteos/animal-contado.js';
import { AnularConteo } from '../aplicacion/casos-uso/conteos/anular-conteo.js';
import { CerrarConteo } from '../aplicacion/casos-uso/conteos/cerrar-conteo.js';
import { ListarConteos, ListarFaltantesDelConteo } from '../aplicacion/casos-uso/conteos/consultar-conteos.js';
import type { DependenciasDeConteos } from '../aplicacion/casos-uso/conteos/dependencias-de-conteos.js';
import { RegistrarAnimalesContados } from '../aplicacion/casos-uso/conteos/registrar-animales-contados.js';
import { RegistrarFaltanteDelConteo } from '../aplicacion/casos-uso/conteos/registrar-faltante-del-conteo.js';
import { RegistrarLineasDeConteo } from '../aplicacion/casos-uso/conteos/registrar-lineas-de-conteo.js';
import { altaDePrueba } from './altas-de-prueba.js';
import { dependenciasDeAnimalesEnMemoria } from './dobles-de-animales.js';
import { CierresEnMemoria } from './dobles-de-cierre.js';
import { CabezasDelHatoFijas, ConteosEnMemoria, PotrerosDePrueba } from './dobles-de-conteos.js';
import { ConfiguracionDeGanaderiaFija } from './dobles-de-ganaderia.js';
import { JornadasEnMemoria } from './dobles-de-lactancias-y-jornadas.js';
import { PermisosFijos } from './dobles-de-leche.js';
import { LocalidadesDePrueba } from './dobles-de-lotes.js';

export const operador = operadorDePrueba();
export const POTRERO = Identificador.nuevo().valor;
export const POTRERO_AJENO = Identificador.nuevo().valor;

export const apertura = (cambios: Partial<SolicitudDeConteo> = {}): SolicitudDeConteo => ({
  localidadId: 'finca',
  fecha: '2026-12-10',
  responsable: 'Don Pedro',
  jornadaId: null,
  observaciones: null,
  ...cambios,
});

export const linea = (cambios: Partial<SolicitudDeLineaDeConteo> = {}): SolicitudDeLineaDeConteo => ({
  parcelaId: null,
  especie: 'bovino',
  categoria: 'vaca',
  propiedad: 'propio',
  cabezasContadas: 10,
  ...cambios,
});

/** El caso de uso de las bajas, que solo anota lo que le piden. */
const bajasQueSeAnotan = (pedidas: SolicitudDeBaja[]) => ({
  ejecutar: async (_operador: unknown, solicitud: SolicitudDeBaja) => {
    pedidas.push(solicitud);
    return { baja: { id: 'baja-1' }, avisos: [] } as unknown as ResultadoDeBaja;
  },
});

/** Los que una prueba toca directamente. */
const dobladosAparte = (habilitadas: ('bovino' | 'bubalino')[]) => {
  return {
    configuracion: new ConfiguracionDeGanaderiaFija(habilitadas),
    hato: new CabezasDelHatoFijas(),
    jornadas: new JornadasEnMemoria(),
    permisos: new PermisosFijos(['ganaderia.bajas.crear']),
    auditoria: new AuditoriaEnMemoria(),
  };
};

/** Los dobles de la prueba, a la vista para que cada una pida lo que necesita (permisos, cierres, hato…). */
function dobles(habilitadas: ('bovino' | 'bubalino')[]) {
  const { dependencias: deAnimales, repositorio } = dependenciasDeAnimalesEnMemoria();
  const conteos = new ConteosEnMemoria();
  const [cierres, bajasPedidas] = [new CierresEnMemoria(), [] as SolicitudDeBaja[]];
  const propios = dobladosAparte(habilitadas);
  const dependencias: DependenciasDeConteos = {
    ...propios,
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: conteos,
    consultas: conteos,
    localidades: new LocalidadesDePrueba(),
    animales: repositorio,
    parcelas: new PotrerosDePrueba({ [POTRERO]: 'finca', [POTRERO_AJENO]: 'otra-finca' }),
    configuracion: propios.configuracion,
    cierre: new RevisorDelCierre(cierres),
    bajas: bajasQueSeAnotan(bajasPedidas),
    lotes: new LotesEnMemoria(new PertenenciasEnMemoria()),
    libro: new MovimientosEnMemoria(),
    entradas: { ejecutar: async () => ({}) as LibroDeLoteDto },
    reloj: new RelojFijo('2026-12-14'),
  };
  return { dependencias, deAnimales, cierres, bajasPedidas, ...propios };
}

/** Todo lo que usan los casos de uso del conteo, en memoria. */
export async function escenario(habilitadas: ('bovino' | 'bubalino')[] = ['bovino', 'bubalino']) {
  const { dependencias, deAnimales, ...aparte } = dobles(habilitadas);
  const darDeAlta = new DarDeAltaAnimal(deAnimales);
  return {
    ...aparte,
    darDeAlta: async (arete: string) => (await darDeAlta.ejecutar(operador, altaDePrueba(arete))).animal.id,
    abrir: new AbrirConteo(dependencias),
    lineas: new RegistrarLineasDeConteo(dependencias),
    animales: new RegistrarAnimalesContados(dependencias),
    anotarAnimal: new AnotarAnimalContado(dependencias),
    quitarAnimal: new QuitarAnimalContado(dependencias),
    animalesVistos: new ListarAnimalesVistosDelConteo(dependencias),
    cerrar: new CerrarConteo(dependencias),
    anular: new AnularConteo(dependencias),
    listar: new ListarConteos(dependencias),
    faltantes: new ListarFaltantesDelConteo(dependencias),
    faltante: new RegistrarFaltanteDelConteo(dependencias),
  };
}

export type Escenario = Awaited<ReturnType<typeof escenario>>;
