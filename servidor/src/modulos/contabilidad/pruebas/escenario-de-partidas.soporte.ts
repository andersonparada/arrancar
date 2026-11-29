import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import { CrearCuenta } from '../aplicacion/casos-uso/cuentas/crear-cuenta.js';
import { AnularPartida } from '../aplicacion/casos-uso/partidas/anular-partida.js';
import { AprobarPartida } from '../aplicacion/casos-uso/partidas/aprobar-partida.js';
import { ListarPartidas, ObtenerPartida } from '../aplicacion/casos-uso/partidas/consultar-partidas.js';
import { ContabilizarPartida } from '../aplicacion/casos-uso/partidas/contabilizar-partida.js';
import { CrearPartida } from '../aplicacion/casos-uso/partidas/crear-partida.js';
import type { DependenciasDePartidas } from '../aplicacion/casos-uso/partidas/dependencias-de-partidas.js';
import { DevolverPartida } from '../aplicacion/casos-uso/partidas/devolver-partida.js';
import { EditarBorrador } from '../aplicacion/casos-uso/partidas/editar-borrador.js';
import { EliminarBorrador } from '../aplicacion/casos-uso/partidas/eliminar-borrador.js';
import { EnviarAAprobar } from '../aplicacion/casos-uso/partidas/enviar-a-aprobar.js';
import { ReversarPartida } from '../aplicacion/casos-uso/partidas/reversar-partida.js';
import type { SolicitudDeCuenta } from '../aplicacion/dto/cuenta.dto.js';
import type { PermisosDePartida, SolicitudDePartida } from '../aplicacion/dto/partida.dto.js';
import { InicioContable } from '../dominio/inicio.js';
import { CuentasEnMemoria } from './dobles-de-cuentas.js';
import { IniciosEnMemoria } from './dobles-de-inicio.js';
import {
  AuxiliaresFijos,
  ConfiguracionDePartidasFija,
  CuentasDeLineasEnMemoria,
  PartidasEnMemoria,
  PeriodosEnMemoria,
} from './dobles-de-partidas.js';
import { solicitudDeCuenta } from './escenario-de-enlaces.soporte.js';

export const operador = operadorDePrueba();
export const HOY = '2026-09-29';
export const SIN_PERMISOS: PermisosDePartida = { enCuentasDeControl: false, aprobarPropias: false };

/** Una partida cuadrada de Q100.00 entre dos cuentas; `cambios` ajusta lo que la prueba necesite. */
export function solicitudDePartida(
  cuentas: { debe: string; haber: string },
  cambios: Partial<SolicitudDePartida> = {},
): SolicitudDePartida {
  return {
    tipo: 'diario',
    fecha: '2026-09-15',
    glosa: 'Pago de alquiler de septiembre',
    lineas: [
      { cuentaId: cuentas.debe, debe: '100.00', haber: '0' },
      { cuentaId: cuentas.haber, debe: '0', haber: '100.00' },
    ],
    ...cambios,
  };
}

/** Los casos de uso de las partidas sobre dobles en memoria, con el inicio de la contabilidad y cuatro cuentas creadas. */
export async function armarEscenarioDePartidas() {
  const cuentas = new CuentasEnMemoria();
  const inicios = new IniciosEnMemoria();
  const partidas = new PartidasEnMemoria(cuentas);
  const periodos = new PeriodosEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const reloj = new RelojFijo(HOY);
  const configuracion = new ConfiguracionDePartidasFija();
  const auxiliares = new AuxiliaresFijos();
  await inicios.agregar(
    InicioContable.crear(Identificador.desde(operador.empresaId), {
      fecha: '2026-01-01',
      caso: 'desde_la_carga',
      mascara: '9.9.99.99',
      plantilla: null,
      firmaRepresentante: null,
      firmaContador: null,
      registroDelContador: null,
    }),
  );
  const dependencias: DependenciasDePartidas = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    correlativos: new CorrelativosEnMemoria(true),
    reloj,
    documentos: {} as DependenciasDePartidas['documentos'],
    partidas,
    consultas: partidas,
    periodos,
    cuentas: new CuentasDeLineasEnMemoria(cuentas),
    auxiliares,
    inicios,
    configuracion,
  };
  const crearCuenta = new CrearCuenta({
    unidadDeTrabajo: dependencias.unidadDeTrabajo,
    auditoria,
    repositorio: cuentas,
    consultas: cuentas,
    inicios,
  });
  await crearCuenta.ejecutar(
    operador,
    solicitudDeCuenta({ codigo: '1', nombre: 'Activo', esDeDetalle: false, rubro: null }),
  );
  const crearDetalle = (cambios: Partial<SolicitudDeCuenta>) =>
    crearCuenta.ejecutar(operador, solicitudDeCuenta(cambios));
  const banco = await crearDetalle({ codigo: '1.1', nombre: 'Bancos' });
  const caja = await crearDetalle({ codigo: '1.2', nombre: 'Caja' });
  return {
    auditoria,
    cuentas,
    inicios,
    partidas,
    periodos,
    reloj,
    configuracion,
    auxiliares,
    banco,
    caja,
    crearDetalle,
    /** Una partida de Q100.00 de la caja al banco. */
    solicitud: (cambios: Partial<SolicitudDePartida> = {}) =>
      solicitudDePartida({ debe: banco.id, haber: caja.id }, cambios),
    crear: new CrearPartida(dependencias),
    editar: new EditarBorrador(dependencias),
    eliminar: new EliminarBorrador(dependencias),
    enviar: new EnviarAAprobar(dependencias),
    aprobar: new AprobarPartida(dependencias),
    devolver: new DevolverPartida(dependencias),
    contabilizar: new ContabilizarPartida(dependencias),
    anular: new AnularPartida(dependencias),
    reversar: new ReversarPartida(dependencias),
    listar: new ListarPartidas(dependencias),
    obtener: new ObtenerPartida(dependencias),
  };
}
