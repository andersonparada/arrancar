import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ListarCajas } from '../aplicacion/casos-uso/cajas/listar-cajas.js';
import type { ListarFormasParaCertificar } from '../aplicacion/casos-uso/formas-con-certificador/listar-formas-para-certificar.js';
import type { ListarFormas } from '../aplicacion/casos-uso/formas/listar-formas.js';
import type { ListarMediosDePago } from '../aplicacion/casos-uso/medios-de-pago/listar-medios-de-pago.js';
import type { ListarProductos } from '../aplicacion/casos-uso/productos/listar-productos.js';
import type { ListarTurnos } from '../aplicacion/casos-uso/turnos/listar-turnos.js';
import type { ObtenerDatosDelMostrador } from '../aplicacion/casos-uso/ventas/obtener-datos-del-mostrador.js';
import type { ObtenerOpcionesDelMostrador } from '../aplicacion/casos-uso/ventas/obtener-opciones-del-mostrador.js';
import type { ObtenerMenuDelMostrador } from '../aplicacion/casos-uso/ventas/obtener-menu-del-mostrador.js';

export interface CasosDeUsoDelMostrador {
  cajas: ListarCajas;
  turnos: ListarTurnos;
  formas: ListarFormas;
  formasConCertificador: ListarFormasParaCertificar;
  productos: ListarProductos;
  medios: ListarMediosDePago;
  menu: ObtenerMenuDelMostrador;
  datos: ObtenerDatosDelMostrador;
  opciones: ObtenerOpcionesDelMostrador;
}

/** Lo que el mostrador lee con solo `ventas.crear`: reúne las listas; no contiene reglas de negocio. */
export class MostradorControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDelMostrador) {}

  catalogo = async (solicitud: FastifyRequest) => {
    const operador = operadorDe(solicitud);
    const { cajas, turnos, formas, formasConCertificador, productos, medios, datos, opciones } = this.casosDeUso;
    const delCatalogo = await productos.ejecutar(operador);
    const preguntas = await opciones.ejecutar(operador, delCatalogo);
    return {
      cajas: (await cajas.ejecutar(operador)).filter((caja) => caja.activa),
      turnosAbiertos: await turnos.ejecutar(operador, { cajaId: null, estado: 'abierto' }),
      formas: [
        ...(await formas.ejecutar(operador)).filter((forma) => forma.activa),
        ...(await formasConCertificador.ejecutar(operador)),
      ],
      productos: delCatalogo.filter((producto) => producto.activo),
      ...(preguntas.length > 0 && { opciones: preguntas }),
      medios: (await medios.ejecutar(operador)).filter((medio) => medio.activo),
      ...(await datos.ejecutar(operador)),
    };
  };

  menu = (solicitud: FastifyRequest) => this.casosDeUso.menu.ejecutar(operadorDe(solicitud));
}
