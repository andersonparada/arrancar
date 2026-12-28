import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { EditarPesajeDeLote } from '../aplicacion/casos-uso/pesajes/editar-pesaje-de-lote.js';
import { EditarPesaje } from '../aplicacion/casos-uso/pesajes/editar-pesaje.js';
import { EliminarPesajeDeLote } from '../aplicacion/casos-uso/pesajes/eliminar-pesaje-de-lote.js';
import { EliminarPesaje } from '../aplicacion/casos-uso/pesajes/eliminar-pesaje.js';
import {
  HistorialDePesosDelAnimal,
  ListarPesajes,
  ObtenerPesaje,
} from '../aplicacion/casos-uso/pesajes/consultar-pesajes.js';
import { HistorialDePesosDelLote } from '../aplicacion/casos-uso/pesajes/historial-de-pesos-del-lote.js';
import { RegistrarPesajeDeLote } from '../aplicacion/casos-uso/pesajes/registrar-pesaje-de-lote.js';
import { RegistrarPesaje } from '../aplicacion/casos-uso/pesajes/registrar-pesaje.js';
import { RegistrarPesajes } from '../aplicacion/casos-uso/pesajes/registrar-pesajes.js';
import { PesajesDeLoteControlador } from '../http/pesajes-de-lote.controlador.js';
import { rutasPesajesDeLote } from '../http/pesajes-de-lote.rutas.js';
import { PesajesControlador } from '../http/pesajes.controlador.js';
import { rutasPesajes } from '../http/pesajes.rutas.js';
import {
  ConsultasPesajesDeLoteDrizzle,
  ConsultasPesajesDrizzle,
} from '../infraestructura/persistencia/consultas-pesajes.drizzle.js';
import { RepositorioAnimalesDrizzle } from '../infraestructura/persistencia/repositorio-animales.drizzle.js';
import { PertenenciasALotesDrizzle } from '../infraestructura/persistencia/pertenencias-a-lotes.drizzle.js';
import { RepositorioMovimientosDeLoteDrizzle } from '../infraestructura/persistencia/repositorio-movimientos-de-lote.drizzle.js';
import { RepositorioJornadasDrizzle } from '../infraestructura/persistencia/repositorio-jornadas.drizzle.js';
import { RepositorioLotesDrizzle } from '../infraestructura/persistencia/repositorio-lotes.drizzle.js';
import {
  RepositorioPesajesDeLoteDrizzle,
  RepositorioPesajesDrizzle,
} from '../infraestructura/persistencia/repositorio-pesajes.drizzle.js';

const dependenciasDePesajes = () => {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    repositorio: new RepositorioPesajesDrizzle(),
    consultas: new ConsultasPesajesDrizzle(),
    animales: new RepositorioAnimalesDrizzle(),
    jornadas: new RepositorioJornadasDrizzle(),
  };
};

/** Raíz de composición de los pesajes de animales: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDePesajes() {
  const dependencias = dependenciasDePesajes();
  const casos = {
    listar: new ListarPesajes(dependencias),
    obtener: new ObtenerPesaje(dependencias),
    historial: new HistorialDePesosDelAnimal(dependencias),
    registrar: new RegistrarPesaje(dependencias),
    registrarEnSerie: new RegistrarPesajes(dependencias),
    editar: new EditarPesaje(dependencias),
    eliminar: new EliminarPesaje(dependencias),
  };
  return rutasPesajes(new PesajesControlador(casos));
}

/** Raíz de composición de los pesajes de lote. */
export function rutasDePesajesDeLote() {
  const compartidas = dependenciasCompartidas();
  const dependencias = {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    repositorio: new RepositorioPesajesDeLoteDrizzle(),
    consultas: new ConsultasPesajesDeLoteDrizzle(),
    lotes: new RepositorioLotesDrizzle(),
    movimientos: new RepositorioMovimientosDeLoteDrizzle(),
    pertenencias: new PertenenciasALotesDrizzle(),
  };
  const casos = {
    historial: new HistorialDePesosDelLote(dependencias),
    registrar: new RegistrarPesajeDeLote(dependencias),
    editar: new EditarPesajeDeLote(dependencias),
    eliminar: new EliminarPesajeDeLote(dependencias),
  };
  return rutasPesajesDeLote(new PesajesDeLoteControlador(casos));
}
