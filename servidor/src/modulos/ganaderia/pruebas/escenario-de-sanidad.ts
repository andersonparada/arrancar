import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import { DarDeAltaAnimal } from '../aplicacion/casos-uso/animales/dar-de-alta-animal.js';
import { AnularAplicacion } from '../aplicacion/casos-uso/sanidad/anular-aplicacion.js';
import { AnimalesEnRetiro, SanidadDelAnimal } from '../aplicacion/casos-uso/sanidad/consultar-sanidad.js';
import type { DependenciasDeSanidad } from '../aplicacion/casos-uso/sanidad/dependencias-de-sanidad.js';
import { EliminarAplicacion } from '../aplicacion/casos-uso/sanidad/eliminar-aplicacion.js';
import { RegistrarAplicacion } from '../aplicacion/casos-uso/sanidad/registrar-aplicacion.js';
import { RegistrarAplicaciones } from '../aplicacion/casos-uso/sanidad/registrar-aplicaciones.js';
import type { SolicitudDeAplicacion } from '../aplicacion/dto/aplicacion-sanitaria.dto.js';
import type { RepositorioJornadas } from '../aplicacion/puertos/repositorio-jornadas.js';
import { AplicacionSanitaria } from '../dominio/aplicacion-sanitaria.js';
import { Jornada } from '../dominio/jornada.js';
import { ProductoSanitario } from '../dominio/producto-sanitario.js';
import { altaDePrueba } from './altas-de-prueba.js';
import { dependenciasDeAnimalesEnMemoria } from './dobles-de-animales.js';
import { AplicacionesEnMemoria } from './dobles-de-aplicaciones.js';
import { InventarioEnMemoria } from './dobles-de-inventario.js';
import { ProductosSanitariosEnMemoria } from './dobles-de-productos-sanitarios.js';

export const operador = operadorDePrueba();
const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
export const JORNADA_ABIERTA = Identificador.nuevo<'Jornada'>().valor;
export const JORNADA_CERRADA = Identificador.nuevo<'Jornada'>().valor;
export const ARTICULO_DEL_PRODUCTO = Identificador.nuevo().valor;

/** Dos jornadas de prueba, ambas de la finca de los animales de prueba: una abierta y una cerrada. */
function jornadasDePrueba(): RepositorioJornadas {
  const abrir = (id: string, cerrada: boolean) =>
    Jornada.reconstruir({
      id: Identificador.desde(id),
      empresaId,
      fecha: '2026-11-01',
      localidadId: 'finca',
      loteId: null,
      actividad: 'sanidad',
      responsable: 'Don Pedro',
      observaciones: null,
      cerrada,
    });
  const todas = [abrir(JORNADA_ABIERTA, false), abrir(JORNADA_CERRADA, true)];
  return {
    buscar: async (id) => todas.find((j) => j.id.valor === id.valor) ?? null,
    agregar: async () => {},
    guardar: async () => {},
    eliminar: async () => {},
  };
}

const datosDelProducto = (cambios: Partial<Parameters<typeof ProductoSanitario.crear>[1]> = {}) => ({
  nombre: 'Ivermectina',
  tipo: 'desparasitante' as const,
  principioActivo: null,
  diasDeRetiroDeLeche: 3,
  diasDeRetiroDeCarne: 28,
  dosisSugerida: null,
  unidadDeDosis: null,
  articuloId: null,
  activo: true,
  ...cambios,
});

/** Tres productos: uno con retiro (3 días de leche y 28 de carne), uno inactivo y uno sin retiro. */
async function productosDePrueba() {
  const productos = new ProductosSanitariosEnMemoria();
  const ivermectina = ProductoSanitario.crear(empresaId, datosDelProducto());
  const inactivo = ProductoSanitario.crear(empresaId, datosDelProducto({ nombre: 'Viejo', activo: false }));
  const vitamina = datosDelProducto({ nombre: 'Vitamina', diasDeRetiroDeLeche: 0, diasDeRetiroDeCarne: 0 });
  const sinRetiro = ProductoSanitario.crear(empresaId, vitamina);
  const conArticulo = ProductoSanitario.crear(
    empresaId,
    datosDelProducto({ nombre: 'Oxitetraciclina', articuloId: ARTICULO_DEL_PRODUCTO }),
  );
  for (const producto of [ivermectina, inactivo, sinRetiro, conArticulo]) await productos.agregar(producto);
  return {
    productos,
    conArticuloId: conArticulo.id.valor,
    ivermectinaId: ivermectina.id.valor,
    inactivoId: inactivo.id.valor,
    sinRetiroId: sinRetiro.id.valor,
  };
}

function casosDeUso(dependencias: DependenciasDeSanidad) {
  return {
    registrar: new RegistrarAplicacion(dependencias),
    registrarEnSerie: new RegistrarAplicaciones(dependencias),
    anular: new AnularAplicacion(dependencias),
    eliminar: new EliminarAplicacion(dependencias),
    sanidad: new SanidadDelAnimal(dependencias),
    enRetiro: new AnimalesEnRetiro(dependencias),
  };
}

/** Dos vacas, tres productos y los casos de uso de la sanidad, todo en memoria. */
export async function escenario() {
  const base = dependenciasDeAnimalesEnMemoria();
  const alta = new DarDeAltaAnimal(base.dependencias);
  const vaca = (await alta.ejecutar(operador, altaDePrueba('A-1'))).animal.id;
  const otra = (await alta.ejecutar(operador, altaDePrueba('A-2'))).animal.id;
  const { productos, ...ids } = await productosDePrueba();
  const aplicaciones = new AplicacionesEnMemoria(operador.usuarioId);
  const auditoria = new AuditoriaEnMemoria();
  const inventario = new InventarioEnMemoria();
  const dependencias: DependenciasDeSanidad = {
    inventario,
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: aplicaciones,
    consultas: aplicaciones,
    animales: base.repositorio,
    productos,
    jornadas: jornadasDePrueba(),
    auditoria,
    reloj: new RelojFijo('2026-12-01'),
  };
  return { vaca, otra, base, aplicaciones, auditoria, inventario, ...ids, ...casosDeUso(dependencias) };
}

export type EscenarioDeSanidad = Awaited<ReturnType<typeof escenario>>;

/** La solicitud de aplicar un producto a un animal; `cambios` pisa lo que la prueba necesite. */
export const solicitudDeAplicacion = (
  productoId: string,
  animalId: string,
  cambios: Partial<SolicitudDeAplicacion> = {},
): SolicitudDeAplicacion => ({
  animalId,
  fecha: '2026-11-20',
  productoId,
  motivo: null,
  dosis: null,
  unidadDeDosis: null,
  via: null,
  aplicadoPor: null,
  diasDeRetiroDeLeche: null,
  diasDeRetiroDeCarne: null,
  jornadaId: null,
  claveDeCaptura: null,
  ...cambios,
});

/** Hace que la aplicación parezca haber descargado inventario (lo hará GAN-10). */
export async function simularDescarga(aplicaciones: AplicacionesEnMemoria, id: string): Promise<void> {
  const aplicacion = (await aplicaciones.buscar(Identificador.desde(id)))!;
  await aplicaciones.guardarAnulacion(
    AplicacionSanitaria.reconstruir({ ...aplicacion.instantanea(), documentoDeInventarioId: crypto.randomUUID() }),
  );
}
