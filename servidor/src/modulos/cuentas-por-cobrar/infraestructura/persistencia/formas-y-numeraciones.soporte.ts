import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { dependenciasCompartidas } from '../../../core/compartido/infraestructura/dependencias-compartidas.js';
import { establecerRegistroModulos } from '../../../core/modulos-sistema/registro-global.js';
import { RegistroModulos } from '../../../core/modulos-sistema/registro-modulos.js';
import { definicionesModulos } from '../../../indice.js';
import type { SolicitudDeFormaNueva } from '../../aplicacion/dto/forma-de-venta.dto.js';
import { ConsultasFormasDrizzle } from './consultas-formas.drizzle.js';
import { ConsultasNumeracionesDrizzle } from './consultas-numeraciones.drizzle.js';
import { armarEscenario, comoPropietario, contextoDe, limpiarEscenario, type Escenario } from './escenario.soporte.js';
import { AccesoACajasDrizzle, ReferenciasDeNumeracionDrizzle } from './referencias-de-cajas.drizzle.js';
import { ReferenciasDeFormaDrizzle } from './referencias-de-forma.drizzle.js';
import { RepositorioFormasDrizzle } from './repositorio-formas.drizzle.js';
import { RepositorioNumeracionesDrizzle } from './repositorio-numeraciones.drizzle.js';
import { guardiaDePrueba } from '../../aplicacion/funciones/dobles-de-funciones.soporte.js';

/** Siembra el escenario de las pruebas de formas y numeraciones y deja listo el registro de módulos. */
export async function prepararEscenarioDeFormas(nombre: string): Promise<Escenario> {
  const escenario = await armarEscenario(nombre);
  establecerRegistroModulos(new RegistroModulos(definicionesModulos));
  return escenario;
}

/** Quita el escenario: la auditoría de la cuenta lo impide si se deja, así que va primero. */
export async function limpiarEscenarioDeFormas(escenario: Escenario): Promise<void> {
  await comoPropietario('delete from core.auditoria where cuenta_id = $1', [escenario.cuentaId]);
  await limpiarEscenario(escenario);
}

export const operadorDe = (escenario: Escenario, usuarioId: string, recursosAlcanceTotal: string[] = []): Operador => ({
  ...contextoDe(escenario, usuarioId, recursosAlcanceTotal),
  esSuperacceso: false,
});

/** El usuario A tiene asignada la «Caja 1» y ve todas; el B no tiene asignada ninguna y no ve todas. */
export const usuarioQueVeTodas = (escenario: Escenario) =>
  operadorDe(escenario, escenario.usuarioA, ['cuentas-por-cobrar.cajas']);

/** Las dependencias reales de los casos de uso de las numeraciones. */
export function dependenciasDeNumeraciones() {
  const compartidas = dependenciasCompartidas();
  return {
    guardia: guardiaDePrueba(compartidas.unidadDeTrabajo),
    auditoria: compartidas.auditoria,
    correlativos: compartidas.correlativos,
    reloj: compartidas.reloj,
    repositorio: new RepositorioNumeracionesDrizzle(),
    consultas: new ConsultasNumeracionesDrizzle(),
    referencias: new ReferenciasDeNumeracionDrizzle(),
    cajas: new AccesoACajasDrizzle(),
  };
}

/** Las dependencias reales de los casos de uso de las formas. */
export function dependenciasDeFormas() {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  return {
    guardia: guardiaDePrueba(unidadDeTrabajo),
    auditoria,
    repositorio: new RepositorioFormasDrizzle(),
    consultas: new ConsultasFormasDrizzle(),
    referencias: new ReferenciasDeFormaDrizzle(),
    numeraciones: new RepositorioNumeracionesDrizzle(),
    consultasDeNumeraciones: new ConsultasNumeracionesDrizzle(),
  };
}

/** Letras y dígitos que no arman ni imitan una palabra fiscal prohibida (con los hexadecimales a veces salía «FAC» o «D7E»). */
const SEGUROS = 'GHJKMQWXYZBOP269';

const prefijoAlAzar = () =>
  `P${[...randomUUID().slice(0, 4)].map((digito) => SEGUROS[Number.parseInt(digito, 16)]).join('')}`;

/** Una forma de control con nombre y prefijo propios, para que dos no choquen. */
export const nuevaForma = (cambios: Partial<SolicitudDeFormaNueva> = {}): SolicitudDeFormaNueva => ({
  nombre: `Forma ${randomUUID().slice(0, 6)}`,
  activa: true,
  tituloDelComprobante: 'Comprobante de venta',
  plantilla: 'ticket_80',
  admiteCredito: false,
  aplicaATodasLasCajas: true,
  aplicaATodosLosUsuarios: true,
  cajas: [],
  usuarios: [],
  prefijo: prefijoAlAzar(),
  ...cambios,
});

export const auditoriaDe = (recurso: string, registroId: string) =>
  comoPropietario<{ accion: string; anterior: unknown }>(
    `select accion, anterior from core.auditoria where recurso = $1 and registro_id = $2 order by creado_en, id`,
    [recurso, registroId],
  );
