export { permisosDeDescuentos } from '../permisos-de-descuentos.js';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { AnularDescuento } from '../aplicacion/casos-uso/descuentos/anular-descuento.js';
import { CrearDescuento } from '../aplicacion/casos-uso/descuentos/crear-descuento.js';
import type { DependenciasDeDescuentos } from '../aplicacion/casos-uso/descuentos/dependencias-de-descuentos.js';
import { ListarDescuentosParaExcel } from '../aplicacion/casos-uso/descuentos/listar-descuentos-para-excel.js';
import { EditarDescuento } from '../aplicacion/casos-uso/descuentos/editar-descuento.js';
import { ListarDescuentos, ObtenerDescuento } from '../aplicacion/casos-uso/descuentos/listar-y-obtener-descuentos.js';
import {
  RegistrarAnticipo,
  type DependenciasDeAnticipos,
} from '../aplicacion/casos-uso/descuentos/registrar-anticipo.js';
import { PagarAnticipo } from '../aplicacion/casos-uso/descuentos/pagar-anticipo.js';
import { TerminarDescuento } from '../aplicacion/casos-uso/descuentos/terminar-descuento.js';
import { intercambioDeDescuentos } from './descuentos-excel.js';
import { DescuentosControlador } from '../http/descuentos.controlador.js';
import { rutasDeDescuentos } from '../http/descuentos.rutas.js';
import { OrdenesABancosEnMediador } from '../infraestructura/ordenes-a-bancos-en-mediador.js';
import { ConsultasDeTercerosParaExcel } from '../infraestructura/persistencia/consultas-de-terceros-para-excel.drizzle.js';
import { ConsultasDeTrabajadoresParaExcel } from '../infraestructura/persistencia/consultas-de-trabajadores-para-excel.drizzle.js';
import { ConsultasDeDescuentosDrizzle } from '../infraestructura/persistencia/consultas-de-descuentos.drizzle.js';
import { PoliticasDeAnticiposEnConfiguracion } from '../infraestructura/politicas-de-anticipos-en-configuracion.js';
import { RegistroDeOperacionesDrizzle } from '../infraestructura/persistencia/registro-de-operaciones.drizzle.js';
import { RepositorioDeDescuentosDrizzle } from '../infraestructura/persistencia/repositorio-de-descuentos.drizzle.js';

/** Lo que comparten todos los casos de uso de los descuentos: la base y, para los que pagan o informan, Bancos y los eventos. */
function dependenciasDeDescuentos() {
  const compartidas = dependenciasCompartidas();
  const comunes = {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    descuentos: new RepositorioDeDescuentosDrizzle(),
    consultas: new ConsultasDeDescuentosDrizzle(),
  };
  const conBancos = {
    ...comunes,
    bancos: new OrdenesABancosEnMediador(new ModulosActivosDeLaCuentaEnRegistro()),
    reloj: compartidas.reloj,
    periodos: new PeriodosContablesEnMediador(),
    eventos: compartidas.publicadorDeEventos,
    politicas: new PoliticasDeAnticiposEnConfiguracion(),
  };
  return { comunes, conBancos };
}

/** Raíz de composición de los descuentos programados y los anticipos: aquí se eligen las implementaciones concretas. */
export function rutasDeDescuentosComponidas(): FastifyPluginAsyncZod {
  const { comunes, conBancos } = dependenciasDeDescuentos();
  const crear = new CrearDescuento({ ...comunes, eventos: conBancos.eventos, bancos: conBancos.bancos });
  const listar = new ListarDescuentosParaExcel({
    ...comunes,
    personas: new ConsultasDeTrabajadoresParaExcel(),
    terceros: new ConsultasDeTercerosParaExcel(),
  });
  return rutasDeDescuentos(
    controladorDeDescuentos(comunes, conBancos, crear),
    intercambioDeDescuentos({ listar, crear }),
  );
}

function controladorDeDescuentos(
  comunes: DependenciasDeDescuentos,
  conBancos: Omit<DependenciasDeAnticipos, 'operaciones'>,
  crear: CrearDescuento,
) {
  return new DescuentosControlador({
    listar: new ListarDescuentos(comunes),
    obtener: new ObtenerDescuento(comunes),
    crear,
    editar: new EditarDescuento({ ...comunes, politicas: conBancos.politicas }),
    terminar: new TerminarDescuento({ ...conBancos }),
    anular: new AnularDescuento(conBancos),
    anticipo: new RegistrarAnticipo({ ...conBancos, operaciones: new RegistroDeOperacionesDrizzle() }),
    pagarAnticipo: new PagarAnticipo({ ...conBancos, operaciones: new RegistroDeOperacionesDrizzle() }),
  });
}
