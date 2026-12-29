import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/cuentas-por-pagar-compensaciones.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AnularPagoDeCompensacion } from '../aplicacion/casos-uso/compensaciones/anular-pago-de-compensacion.js';
import { ListarCargosParaCompensar } from '../aplicacion/casos-uso/compensaciones/listar-cargos-para-compensar.js';
import { PagarConCompensacion } from '../aplicacion/casos-uso/compensaciones/pagar-con-compensacion.js';
import { AnularContrasena } from '../aplicacion/casos-uso/contrasenas/anular-contrasena.js';
import { CrearContrasena } from '../aplicacion/casos-uso/contrasenas/crear-contrasena.js';
import { ConsultasDeContrasenasDrizzle } from '../infraestructura/persistencia/consultas-de-contrasenas.drizzle.js';
import { EmpresaQueRetieneDrizzle } from '../infraestructura/persistencia/empresa-que-retiene.drizzle.js';
import { ProveedoresDeContrasenasDrizzle } from '../infraestructura/persistencia/proveedores-de-contrasenas.drizzle.js';
import { piezasDePagos } from './pagos.js';

const MODULO = 'cuentas-por-pagar';

/** Las piezas de pagos más las propias de la mitad por pagar de una compensación. */
function dependencias() {
  const piezas = piezasDePagos();
  const paraContrasenas = {
    ...piezas.paraRegistrar,
    contrasenas: new ConsultasDeContrasenasDrizzle(),
    repositorio: piezas.paraRegistrar.contrasenas,
    proveedores: new ProveedoresDeContrasenasDrizzle(),
    correlativos: dependenciasCompartidas().correlativos,
  };
  return {
    pagar: {
      ...piezas.paraCambiar,
      ...piezas.paraRegistrar,
      crearContrasena: new CrearContrasena(paraContrasenas),
      empresaQueRetiene: new EmpresaQueRetieneDrizzle(),
    },
    anular: {
      ...piezas.paraCambiar,
      consultasDeContrasenas: paraContrasenas.contrasenas,
      anularContrasena: new AnularContrasena(paraContrasenas),
    },
  };
}

/** Raíz de composición de la mitad por pagar de una compensación: solo órdenes del mediador, sin rutas propias. */
export function ordenesDeCompensacionComponidas(): FastifyPluginAsync {
  const { pagar, anular } = dependencias();
  const listar = new ListarCargosParaCompensar(pagar);
  const registrar = new PagarConCompensacion(pagar);
  const deshacer = new AnularPagoDeCompensacion(anular);
  mediador.atender(MODULO, 'cuentas-por-pagar.cargos_para_compensar', (datos, operador) =>
    listar.ejecutar(operador, datos),
  );
  mediador.atender(MODULO, 'cuentas-por-pagar.pagar_con_compensacion', (datos, operador) =>
    registrar.ejecutar(operador, datos),
  );
  mediador.atender(MODULO, 'cuentas-por-pagar.anular_pago_de_compensacion', (datos, operador) =>
    deshacer.ejecutar(operador, datos),
  );
  return async () => {};
}
