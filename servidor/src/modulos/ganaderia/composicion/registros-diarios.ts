import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { AnularRegistroDiario } from '../aplicacion/casos-uso/registros-diarios/anular-registro-diario.js';
import { ConsultarPostura } from '../aplicacion/casos-uso/registros-diarios/consultar-postura.js';
import {
  ListarRegistrosDiarios,
  ResumirRegistrosDelDia,
} from '../aplicacion/casos-uso/registros-diarios/consultar-registros-diarios.js';
import type { DependenciasDeRegistrosDiarios } from '../aplicacion/casos-uso/registros-diarios/dependencias-de-registros-diarios.js';
import { RegistrarRegistroDiario } from '../aplicacion/casos-uso/registros-diarios/registrar-registro-diario.js';
import { RegistrosDiariosControlador } from '../http/registros-diarios.controlador.js';
import { rutasRegistrosDiarios } from '../http/registros-diarios.rutas.js';
import { PermisosDelOperadorEnAutorizacion } from '../infraestructura/permisos-del-operador-en-autorizacion.js';
import { ConsultasSuministrosDrizzle } from '../infraestructura/persistencia/consultas-suministros.drizzle.js';
import { RepositorioRegistrosDiariosDrizzle } from '../infraestructura/persistencia/repositorio-registros-diarios.drizzle.js';
import { dependenciasDeMovimientos } from './movimientos-de-lote.js';

const dependenciasDeRegistrosDiarios = (): DependenciasDeRegistrosDiarios => ({
  ...dependenciasDeMovimientos(),
  registros: new RepositorioRegistrosDiariosDrizzle(),
  suministros: new ConsultasSuministrosDrizzle(),
  permisos: new PermisosDelOperadorEnAutorizacion(permisosDeUsuario),
});

/** Raíz de composición del registro del día de los lotes. */
export function rutasDeRegistrosDiarios() {
  const dependencias = dependenciasDeRegistrosDiarios();
  const casos = {
    listar: new ListarRegistrosDiarios(dependencias),
    resumir: new ResumirRegistrosDelDia(dependencias),
    registrar: new RegistrarRegistroDiario(dependencias),
    anular: new AnularRegistroDiario(dependencias),
    postura: new ConsultarPostura(dependencias),
  };
  return rutasRegistrosDiarios(new RegistrosDiariosControlador(casos));
}
