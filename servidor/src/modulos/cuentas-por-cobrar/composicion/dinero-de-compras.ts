import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import '../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { DependenciasDeCompras } from '../aplicacion/apoyo/compras/dependencias-de-entradas.js';
import { AnularEntradaDeCompra } from '../aplicacion/casos-uso/dinero-de-compras/anular-entrada-de-compra.js';
import { DevolverDeCompra } from '../aplicacion/casos-uso/dinero-de-compras/devolver-de-compra.js';
import { EntrarDeCompra } from '../aplicacion/casos-uso/dinero-de-compras/entrar-de-compra.js';
import { ResponderGuardadoDeLaEmpresa } from '../aplicacion/casos-uso/dinero-de-compras/responder-guardado-de-la-empresa.js';
import { RevisarSalidaParaCompra } from '../aplicacion/casos-uso/dinero-de-compras/revisar-salida-para-compra.js';
import { SacarParaCompra } from '../aplicacion/casos-uso/dinero-de-compras/sacar-para-compra.js';
import { DineroGuardadoDrizzle } from '../infraestructura/persistencia/dinero-guardado.drizzle.js';
import { FuncionesDeLaEmpresaDrizzle } from '../infraestructura/persistencia/funciones-de-la-empresa.drizzle.js';
import { RepositorioDeAjustesDeConteoDrizzle } from '../infraestructura/persistencia/repositorio-de-ajustes-de-conteo.drizzle.js';
import { RepositorioDeEntradasDeValoresDrizzle } from '../infraestructura/persistencia/repositorio-de-entradas-de-valores.drizzle.js';

type DependenciasBase = Omit<
  DependenciasDeCompras,
  'dinero' | 'entradas' | 'ajustesDeConteo' | 'funciones' | 'permisosDeUsuario'
>;

function conLoDeCompras(base: DependenciasBase): DependenciasDeCompras {
  return {
    ...base,
    dinero: new DineroGuardadoDrizzle(),
    entradas: new RepositorioDeEntradasDeValoresDrizzle(),
    ajustesDeConteo: new RepositorioDeAjustesDeConteoDrizzle(),
    funciones: new FuncionesDeLaEmpresaDrizzle(),
    permisosDeUsuario,
  };
}

const MODULO = 'cuentas-por-cobrar';

/** Las órdenes y la pregunta del Libro de compras sobre el dinero guardado (LC-DP-9). */
export function atenderAlLibroDeCompras(base: DependenciasBase): void {
  const dependencias = conLoDeCompras(base);
  const guardado = new ResponderGuardadoDeLaEmpresa(dependencias);
  mediador.responder(MODULO, 'cuentas-por-cobrar.guardado_de_la_empresa', (datos, operador) =>
    guardado.ejecutar(operador, datos),
  );
  const sacar = new SacarParaCompra(dependencias);
  mediador.atender(MODULO, 'cuentas-por-cobrar.sacar_para_compra', (datos, operador) =>
    sacar.ejecutar(operador, datos),
  );
  const revisar = new RevisarSalidaParaCompra(dependencias);
  mediador.atender(MODULO, 'cuentas-por-cobrar.revisar_salida_para_compra', (datos, operador) =>
    revisar.ejecutar(operador, datos),
  );
  atenderLasReversasYEntradas(dependencias);
}

function atenderLasReversasYEntradas(dependencias: DependenciasDeCompras): void {
  const devolver = new DevolverDeCompra(dependencias);
  mediador.atender(MODULO, 'cuentas-por-cobrar.devolver_de_compra', (datos, operador) =>
    devolver.ejecutar(operador, datos),
  );
  const entrar = new EntrarDeCompra(dependencias);
  mediador.atender(MODULO, 'cuentas-por-cobrar.entrar_de_compra', (datos, operador) =>
    entrar.ejecutar(operador, datos),
  );
  const anular = new AnularEntradaDeCompra(dependencias);
  mediador.atender(MODULO, 'cuentas-por-cobrar.anular_entrada_de_compra', (datos, operador) =>
    anular.ejecutar(operador, datos),
  );
}
