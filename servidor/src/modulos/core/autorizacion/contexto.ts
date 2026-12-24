import type { FastifyInstance } from 'fastify';
import { ListarDuenosDeLaEmpresa } from './aplicacion/casos-uso/duenos/listar-duenos-de-la-empresa.js';
import { ListarDuenos } from './aplicacion/casos-uso/duenos/listar-duenos.js';
import { ListarEmpresasDeLaCuenta } from './aplicacion/casos-uso/duenos/listar-empresas-de-la-cuenta.js';
import { NombrarDueno } from './aplicacion/casos-uso/duenos/nombrar-dueno.js';
import { RetirarDueno } from './aplicacion/casos-uso/duenos/retirar-dueno.js';
import type { DuenosDeEmpresas } from './aplicacion/puertos/duenos-de-empresas.js';
import { DuenosControlador } from './http/duenos.controlador.js';
import { rutasDuenos } from './http/duenos.rutas.js';
import { DuenosDeEmpresasDrizzle } from './infraestructura/persistencia/duenos-de-empresas.drizzle.js';
import { EmpresasDeLaCuentaDrizzle } from './infraestructura/persistencia/empresas-de-la-cuenta.drizzle.js';
import { bd } from '../base-datos/conexion.js';
import { AltaDeLaCuentaDrizzle } from '../cuentas/infraestructura/persistencia/alta-de-la-cuenta.drizzle.js';
import type { DependenciasCompartidas } from '../compartido/aplicacion/dependencias-compartidas.js';
import { ActualizarRol } from './aplicacion/casos-uso/actualizar-rol.js';
import { CrearRol } from './aplicacion/casos-uso/crear-rol.js';
import { EliminarRol } from './aplicacion/casos-uso/eliminar-rol.js';
import { ListarPermisosAsignables } from './aplicacion/casos-uso/listar-permisos-asignables.js';
import { ListarRoles } from './aplicacion/casos-uso/listar-roles.js';
import { RolesControlador } from './http/roles.controlador.js';
import { rutasRoles } from './http/roles.rutas.js';
import { CatalogoDePermisosEnRegistro } from './infraestructura/catalogo-de-permisos-en-registro.js';
import { ConsultasRolesDrizzle } from './infraestructura/persistencia/consultas-roles.drizzle.js';
import { PermisosDeUsuarioDrizzle } from './infraestructura/persistencia/permisos-de-usuario.drizzle.js';
import { RepositorioRolesDrizzle } from './infraestructura/persistencia/repositorio-roles.drizzle.js';

/** La sesión y los usuarios también consultan los roles con esta pieza. */
export const consultasRoles = new ConsultasRolesDrizzle(bd);

/** La sesión calcula con esta pieza los permisos efectivos de cada usuario. */
export const permisosDeUsuario = new PermisosDeUsuarioDrizzle(bd);

/** Lo que los módulos preguntan sobre los dueños de una empresa. */
export const duenosDeEmpresas: DuenosDeEmpresas = new DuenosDeEmpresasDrizzle();

function controladorDeDuenos({ unidadDeTrabajo, auditoria }: DependenciasCompartidas): DuenosControlador {
  const empresas = new EmpresasDeLaCuentaDrizzle(bd);
  const piezas = { unidadDeTrabajo, repositorio: new DuenosDeEmpresasDrizzle(), empresas, auditoria };
  return new DuenosControlador({
    empresas: new ListarEmpresasDeLaCuenta(empresas),
    listar: new ListarDuenos(piezas),
    nombrar: new NombrarDueno(piezas),
    retirar: new RetirarDueno(piezas),
    deLaEmpresa: new ListarDuenosDeLaEmpresa(piezas),
  });
}

/** Raíz de composición del contexto de autorización. */
export function componerAutorizacion(compartidas: DependenciasCompartidas) {
  const { unidadDeTrabajo, auditoria } = compartidas;
  const repositorio = new RepositorioRolesDrizzle();
  const catalogo = new CatalogoDePermisosEnRegistro();
  const alta = new AltaDeLaCuentaDrizzle();
  const controlador = new RolesControlador({
    listar: new ListarRoles({ consultas: consultasRoles }),
    listarPermisos: new ListarPermisosAsignables({ catalogo }),
    crear: new CrearRol({ unidadDeTrabajo, repositorio, catalogo, alta }),
    actualizar: new ActualizarRol({ unidadDeTrabajo, repositorio, catalogo, auditoria, alta }),
    eliminar: new EliminarRol({ unidadDeTrabajo, repositorio, auditoria, alta }),
  });
  const rutas = [rutasRoles(controlador), rutasDuenos(controladorDeDuenos(compartidas))];
  return async (app: FastifyInstance) => {
    for (const grupo of rutas) await app.register(grupo);
  };
}
