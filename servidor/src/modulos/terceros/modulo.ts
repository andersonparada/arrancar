import { conEtiquetas } from '../core/modulos-sistema/etiquetas-de-configuracion.js';
import { ETIQUETAS_DE_TERCEROS } from './etiquetas-de-configuracion.js';
import { z } from 'zod';
import type { DependenciasCompartidas } from '../core/compartido/aplicacion/dependencias-compartidas.js';
import { dependenciasCompartidas } from '../core/compartido/infraestructura/dependencias-compartidas.js';
import { definirConfiguracion, type DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { AvisoDeParecidos } from './aplicacion/aviso-de-parecidos.js';
import { CambiarCategoria } from './aplicacion/casos-uso/categorias/cambiar-categoria.js';
import { CrearCategoria } from './aplicacion/casos-uso/categorias/crear-categoria.js';
import { ListarCategorias } from './aplicacion/casos-uso/categorias/listar-categorias.js';
import { AgregarContacto } from './aplicacion/casos-uso/contactos/agregar-contacto.js';
import { BuscarContactos } from './aplicacion/casos-uso/contactos/buscar-contactos.js';
import { CambiarContacto } from './aplicacion/casos-uso/contactos/cambiar-contacto.js';
import { EliminarContacto } from './aplicacion/casos-uso/contactos/eliminar-contacto.js';
import { ListarContactos } from './aplicacion/casos-uso/contactos/listar-contactos.js';
import '../core/contratos/terceros.contratos.js';
import { mediador } from '../core/mediador/contexto.js';
import { AsignarPapel } from './aplicacion/casos-uso/papeles/asignar-papel.js';
import { CompletarDpiDeProveedor } from './aplicacion/casos-uso/papeles/completar-dpi-de-proveedor.js';
import { CompletarNitDeProveedor } from './aplicacion/casos-uso/papeles/completar-nit-de-proveedor.js';
import { CrearClienteDesdeDte } from './aplicacion/casos-uso/papeles/crear-cliente-desde-dte.js';
import { CrearProveedorDesdeDte } from './aplicacion/casos-uso/papeles/crear-proveedor-desde-dte.js';
import { ObtenerCorreosDeProveedor } from './aplicacion/casos-uso/papeles/obtener-correos-de-proveedor.js';
import { RegistrarPersonasIndividuales } from './aplicacion/casos-uso/papeles/registrar-personas-individuales.js';
import { QuitarPapel } from './aplicacion/casos-uso/papeles/quitar-papel.js';
import { ActualizarTercero } from './aplicacion/casos-uso/terceros/actualizar-tercero.js';
import { ListarTerceros } from './aplicacion/casos-uso/terceros/listar-terceros.js';
import { ObtenerFichaDeTercero } from './aplicacion/casos-uso/terceros/obtener-ficha-de-tercero.js';
import { RegistrarTercero } from './aplicacion/casos-uso/terceros/registrar-tercero.js';
import { intercambiosDeTerceros } from './composicion/intercambios.js';
import { CategoriasControlador, ContactosControlador } from './http/contactos-y-categorias.controlador.js';
import { TercerosControlador } from './http/terceros.controlador.js';
import { rutasTerceros, type ControladoresDeTerceros } from './http/terceros.rutas.js';
import { AvisosDePapelesEnMediador } from './infraestructura/avisos-de-papeles-en-mediador.js';
import './infraestructura/catalogo-eventos.js';
import { BusquedaDeContactosDrizzle } from './infraestructura/persistencia/busqueda-de-contactos.drizzle.js';
import {
  ConsultasCategoriasDrizzle,
  ConsultasContactosDrizzle,
} from './infraestructura/persistencia/consultas-contactos-y-categorias.drizzle.js';
import { ConsultasTercerosDrizzle } from './infraestructura/persistencia/consultas-terceros.drizzle.js';
import {
  RepositorioCategoriasDrizzle,
  RepositorioContactosDrizzle,
  RepositorioTercerosDrizzle,
} from './infraestructura/persistencia/repositorios.drizzle.js';
import { permisosDeSoporte } from './permisos-de-soporte.js';

/** Las implementaciones concretas de los puertos del módulo. */
function crearPiezas() {
  const consultasContactos = new ConsultasContactosDrizzle();
  const consultas = new ConsultasTercerosDrizzle(consultasContactos);
  return {
    repositorio: new RepositorioTercerosDrizzle(),
    contactos: new RepositorioContactosDrizzle(),
    categorias: new RepositorioCategoriasDrizzle(),
    consultas,
    consultasContactos,
    consultasCategorias: new ConsultasCategoriasDrizzle(),
    avisoDeParecidos: new AvisoDeParecidos(consultas),
    avisos: new AvisosDePapelesEnMediador(),
  };
}

type Piezas = ReturnType<typeof crearPiezas> & DependenciasCompartidas;

function controladorDeTerceros(piezas: Piezas): TercerosControlador {
  const { unidadDeTrabajo, categorias, contactos, consultas, avisos } = piezas;
  const { repositorio, avisoDeParecidos, publicadorEventos, auditoria, fotos } = piezas;
  const paraGuardar = {
    unidadDeTrabajo,
    repositorio,
    consultas,
    avisoDeParecidos,
    publicadorEventos,
    auditoria,
    fotos,
  };
  return new TercerosControlador({
    listar: new ListarTerceros({ unidadDeTrabajo, consultas }),
    obtenerFicha: new ObtenerFichaDeTercero({ unidadDeTrabajo, consultas }),
    registrar: new RegistrarTercero({ ...paraGuardar, categorias, contactos, avisos }),
    actualizar: new ActualizarTercero(paraGuardar),
    asignarPapel: new AsignarPapel({ ...paraGuardar, categorias, avisos }),
    quitarPapel: new QuitarPapel(paraGuardar),
  });
}

/** Atiende por el mediador las órdenes sobre proveedores y clientes; el permiso lo exige la ruta que origina (o el dato `puedeCrearProveedores` o `puedeCrearClientes`). */
function atenderOrdenes({ unidadDeTrabajo, repositorio, consultas, consultasContactos }: Piezas): void {
  const completarNit = new CompletarNitDeProveedor({ unidadDeTrabajo, repositorio, consultas });
  mediador.atender('terceros', 'terceros.completar_nit', (datos, operador) => completarNit.ejecutar(operador, datos));
  const completarDpi = new CompletarDpiDeProveedor({ unidadDeTrabajo, repositorio, consultas });
  mediador.atender('terceros', 'terceros.completar_dpi', (datos, operador) => completarDpi.ejecutar(operador, datos));
  const correos = new ObtenerCorreosDeProveedor({
    unidadDeTrabajo,
    repositorio,
    consultas,
    contactos: consultasContactos,
  });
  mediador.atender('terceros', 'terceros.obtener_correos_de_proveedor', (datos, operador) =>
    correos.ejecutar(operador, datos.proveedorId),
  );
  const crearProveedor = new CrearProveedorDesdeDte({ unidadDeTrabajo, repositorio, consultas });
  mediador.atender('terceros', 'terceros.crear_proveedor_desde_dte', (datos, operador) =>
    crearProveedor.ejecutar(operador, datos),
  );
  const crearCliente = new CrearClienteDesdeDte({ unidadDeTrabajo, repositorio, consultas });
  mediador.atender('terceros', 'terceros.crear_cliente_desde_dte', (datos, operador) =>
    crearCliente.ejecutar(operador, datos),
  );
  atenderAltaDePersonas({ unidadDeTrabajo, repositorio });
}

/** El alta rápida de Planilla: el permiso es el de quien manda (`planilla.trabajadores.crear`). */
function atenderAltaDePersonas({
  unidadDeTrabajo,
  repositorio,
}: Pick<Piezas, 'unidadDeTrabajo' | 'repositorio'>): void {
  const personas = new RegistrarPersonasIndividuales({ unidadDeTrabajo, repositorio });
  mediador.atender('terceros', 'terceros.registrar_personas_individuales', (datos, operador) =>
    personas.ejecutar(operador, datos.personas),
  );
}

function controladorDeContactos(piezas: Piezas) {
  const { unidadDeTrabajo, auditoria, repositorio, contactos, consultas, consultasContactos } = piezas;
  return new ContactosControlador({
    listar: new ListarContactos({ unidadDeTrabajo, terceros: consultas, contactos: consultasContactos }),
    agregar: new AgregarContacto({ unidadDeTrabajo, terceros: repositorio, contactos, consultas: consultasContactos }),
    cambiar: new CambiarContacto({ unidadDeTrabajo, contactos, consultas: consultasContactos }),
    eliminar: new EliminarContacto({ unidadDeTrabajo, contactos, consultas: consultasContactos, auditoria }),
    buscar: new BuscarContactos({ unidadDeTrabajo, busqueda: new BusquedaDeContactosDrizzle() }),
  });
}

function controladorDeCategorias({ unidadDeTrabajo, auditoria, categorias, consultasCategorias }: Piezas) {
  const dependencias = { unidadDeTrabajo, auditoria, repositorio: categorias, consultas: consultasCategorias };
  return new CategoriasControlador({
    listar: new ListarCategorias(dependencias),
    crear: new CrearCategoria(dependencias),
    cambiar: new CambiarCategoria(dependencias),
  });
}

/** Raíz de composición: el único lugar donde se eligen las implementaciones concretas. */
function componerControladores(compartidas: DependenciasCompartidas): ControladoresDeTerceros {
  const piezas = { ...compartidas, ...crearPiezas() };
  atenderOrdenes(piezas);
  return {
    terceros: controladorDeTerceros(piezas),
    contactos: controladorDeContactos(piezas),
    categorias: controladorDeCategorias(piezas),
    intercambios: intercambiosDeTerceros({ ...piezas, consultasCategorias: piezas.consultasCategorias }),
  };
}

/**
 * Clientes y proveedores. La clave técnica sigue siendo `terceros` (esquema,
 * permisos y rutas); el usuario lo ve como "Clientes".
 */
export const moduloTerceros: DefinicionModulo = {
  clave: 'terceros',
  nombre: 'Clientes',
  descripcion: 'Clientes y proveedores de la cuenta: sus datos, contactos y papeles.',
  dependeDe: [],
  permisosDeSoporte,
  permisos: [
    { clave: 'terceros.ver', descripcion: 'Ver clientes y proveedores' },
    { clave: 'terceros.crear', descripcion: 'Registrar clientes y proveedores, y agregar sus contactos' },
    {
      clave: 'terceros.editar',
      descripcion: 'Editar, inactivar y reactivar clientes y proveedores, y editar sus contactos',
    },
    { clave: 'terceros.eliminar', descripcion: 'Eliminar contactos de clientes y proveedores' },
    { clave: 'clientes.crear', descripcion: 'Registrar a alguien ya como cliente' },
    { clave: 'clientes.editar', descripcion: 'Asignar o cambiar el papel de cliente' },
    { clave: 'clientes.eliminar', descripcion: 'Quitar el papel de cliente' },
    {
      clave: 'proveedores.crear',
      descripcion: 'Registrar a alguien ya como proveedor y crear categorías de proveedores',
    },
    { clave: 'proveedores.editar', descripcion: 'Asignar o cambiar el papel de proveedor y editar sus categorías' },
    { clave: 'proveedores.eliminar', descripcion: 'Quitar el papel de proveedor' },
    { clave: 'terceros.clientes.importar', descripcion: 'Importar clientes desde Excel' },
    { clave: 'terceros.clientes.exportar', descripcion: 'Exportar clientes a Excel' },
    { clave: 'terceros.proveedores.importar', descripcion: 'Importar proveedores desde Excel' },
    { clave: 'terceros.proveedores.exportar', descripcion: 'Exportar proveedores a Excel' },
    { clave: 'terceros.categorias-de-proveedor.importar', descripcion: 'Importar categorías de proveedor desde Excel' },
    { clave: 'terceros.categorias-de-proveedor.exportar', descripcion: 'Exportar categorías de proveedor a Excel' },
  ],
  configuracion: conEtiquetas(
    [
      definirConfiguracion({
        clave: 'terceros.papeles.habilitados',
        descripcion: 'Papeles disponibles (cliente, proveedor) en esta instalación, cuenta o empresa.',
        esquema: z.array(z.enum(['cliente', 'proveedor'])),
        predeterminado: ['cliente', 'proveedor'],
        niveles: ['instalacion', 'cuenta', 'empresa'],
        publica: true,
      }),
      definirConfiguracion({
        clave: 'terceros.clientes.permitir_consumidor_final',
        descripcion: 'Permite registrar clientes como consumidor final (NIT "CF").',
        esquema: z.boolean(),
        predeterminado: true,
        niveles: ['instalacion', 'cuenta', 'empresa'],
        publica: true,
      }),
    ],
    ETIQUETAS_DE_TERCEROS,
  ),
  rutas: rutasTerceros(componerControladores(dependenciasCompartidas())),
};
