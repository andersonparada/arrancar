import { AnularRecepcion } from '../aplicacion/casos-uso/recepciones/anular-recepcion.js';
import type { DependenciasDeRecepciones } from '../aplicacion/casos-uso/recepciones/dependencias.js';
import { RegistrarRecepcion } from '../aplicacion/casos-uso/recepciones/registrar-recepcion.js';
import { CerrarLinea } from '../aplicacion/casos-uso/ordenes/cerrar-linea.js';
import { CrearOrden } from '../aplicacion/casos-uso/ordenes/crear-orden.js';
import { EnviarOrden } from '../aplicacion/casos-uso/ordenes/enviar-orden.js';
import type { RecepcionDto, SolicitudDeRecepcion } from '../aplicacion/dto/recepcion.dto.js';
import type { EntradaParaBodega } from '../aplicacion/puertos/bodega.js';
import type { ConsultasDeRecepciones, NuevaRecepcion } from '../aplicacion/puertos/recepciones.js';
import type { LineaPedida } from '../dominio/linea-de-orden.js';
import { escenarioDeOrdenes } from './dobles.js';

interface Guardada extends NuevaRecepcion {
  estado: 'vigente' | 'anulada';
  motivo: string | null;
}

const dtoDe = ({ lineas, motivo, ...r }: Guardada): RecepcionDto => ({
  ...r,
  registradaEn: '2027-03-10T12:00:00Z',
  mismaPersona: true,
  motivoDeAnulacion: motivo,
  lineas: lineas.map((linea) => ({ ...linea, descripcion: '', unidadNombre: null })),
});

function recibosEnMemoria() {
  const guardadas = new Map<string, Guardada>();
  const repositorio: DependenciasDeRecepciones['recepciones'] = {
    porClave: async (clave) => [...guardadas.values()].find((r) => r.claveDeIdempotencia === clave) ?? null,
    agregar: async (nueva) => void guardadas.set(nueva.id, { ...nueva, estado: 'vigente', motivo: null }),
    anular: async (id, { motivo }) => void guardadas.set(id, { ...guardadas.get(id)!, estado: 'anulada', motivo }),
  };
  const consultas = {
    obtener: async (id: string) => (guardadas.has(id) ? dtoDe(guardadas.get(id)!) : null),
  } as ConsultasDeRecepciones;
  return { repositorio, consultas };
}

function bodegaDeMentira() {
  const entradas: EntradaParaBodega[] = [];
  const anuladas: string[] = [];
  const bodega: DependenciasDeRecepciones['bodega'] = {
    registrarEntrada: async (_, entrada) => {
      entradas.push(entrada);
      return { documentoId: `entrada-${entradas.length}`, avisos: [] };
    },
    anularEntrada: async (_, { recepcionId }) => void anuladas.push(recepcionId),
  };
  return { bodega, entradas, anuladas };
}

type Base = ReturnType<typeof escenarioDeOrdenes>;

async function ordenEnviada(base: Base, cambios: Partial<LineaPedida>): Promise<string> {
  const [linea] = base.solicitud().lineas;
  const pedida = { ...linea!, destinoDelCosto: 'inventario' as const, articuloId: 'articulo', ...cambios };
  const solicitud = base.solicitud({ lineas: [pedida] });
  const { id } = await new CrearOrden(base.dependencias).ejecutar(base.operador, solicitud);
  await new EnviarOrden(base.dependencias).ejecutar(base.operador, { ordenId: id, revision: 1 });
  return id;
}

/** Una orden enviada de 10 a Q112 y lo necesario para recibirla. */
export async function escenarioDeRecepciones(cambios: Partial<LineaPedida> = {}) {
  const base = escenarioDeOrdenes(['terceros', 'libro-de-compras', 'compras', 'inventarios']);
  const ordenId = await ordenEnviada(base, cambios);
  const recibos = recibosEnMemoria();
  const { bodega, entradas, anuladas } = bodegaDeMentira();
  const dependencias: DependenciasDeRecepciones & Base['dependencias'] = {
    ...base.dependencias,
    recepciones: recibos.repositorio,
    consultasDeRecepciones: recibos.consultas,
    bodega,
  };
  const recibir = (cantidad: string, otros: Partial<SolicitudDeRecepcion> = {}) => {
    const lineaDeOrdenId = base.memoria.lineas.get(ordenId)![0]!.id;
    const linea = { lineaDeOrdenId, cantidad, cantidadRechazada: '0', loteId: null, loteNuevo: null };
    const sinDatos = { bodegaId: 'bodega', recibio: null, numeroDeVale: null, observaciones: null };
    const solicitud = { ...sinDatos, revision: 2, fecha: '2027-03-10', claveDeIdempotencia: 'a', ...otros };
    const pedido = { ordenId, solicitud: { ...solicitud, lineas: [linea] } };
    return new RegistrarRecepcion(dependencias).ejecutar(base.operador, pedido);
  };
  const anular = (recepcionId: string) =>
    new AnularRecepcion(dependencias).ejecutar(base.operador, { recepcionId, motivo: 'Se anotó mal' });
  const cerrarLinea = (lineaId: string, revision: number) =>
    new CerrarLinea(dependencias).ejecutar(base.operador, { ordenId, lineaId, motivo: 'No hay más', revision });
  return { ...base, ordenId, entradas, anuladas, recibir, anular, cerrarLinea };
}
